import net from 'node:net';
import { classifyIp, strictV4 } from '../lib/ip.js';
import { strictQuery } from '../lib/validate.js';
import { Router } from 'express';
import { AppError, wrap } from '../lib/errors.js';
import { UpstreamError } from '../lib/http.js';
import { pool } from '../providers/common.js';

const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
const SPECIAL_TLD = new Set(['local', 'localhost', 'internal', 'intranet', 'lan', 'home', 'corp', 'localdomain', 'test', 'invalid', 'example', 'onion', 'arpa']);
const GH_USER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const bad = (what) => new AppError(400, 'bad_query', `q must be ${what}`);
const clean = (q) => String(q ?? '').trim();
const need = {
  domain: (q) => {
    const d = clean(q).toLowerCase().replace(/\.$/, '');
    if (!DOMAIN.test(d) || SPECIAL_TLD.has(d.slice(d.lastIndexOf('.') + 1))) throw bad('a public domain name such as example.com (ASCII or punycode)');
    return d;
  },
  ip: (q) => {
    const v = clean(q), c = classifyIp(v);
    if (!c.ok) throw bad('a valid IPv4 or IPv6 address in standard notation');
    if (!c.public) throw bad(`a public address (${c.reason || 'special-purpose range'} is not allowed)`);
    return v;
  },
  asnOrIp: (q) => {
    const v = clean(q);
    const m = v.match(/^(?:AS)?(\d{1,10})$/i);
    if (m && !strictV4(v)) { if (Number(m[1]) > 4294967295 || Number(m[1]) < 1) throw bad('a valid AS number'); return `AS${Number(m[1])}`; }
    return need.ip(v);
  },
  mac: (q) => { const v = clean(q); if (!/^(?:[0-9a-f]{2}[:-]?){2,5}[0-9a-f]{2}$/i.test(v)) throw bad('a MAC address or vendor prefix, e.g. 44:38:39'); return v.toLowerCase(); },
  github: (q) => { const v = clean(q); if (!GH_USER.test(v)) throw bad('a GitHub username'); return v; },
  cve: (q) => { const v = clean(q).toUpperCase(); const m = v.match(/^CVE-(\d{4})-\d{4,7}$/); if (!m || Number(m[1]) < 1999 || Number(m[1]) > new Date().getUTCFullYear() + 1) throw bad('a CVE id such as CVE-2024-3094'); return v; },
};
const notFound = (e) => e instanceof UpstreamError && /HTTP 404/.test(e.message);
const vcardFn = (e) => e?.vcardArray?.[1]?.find((x) => x[0] === 'fn')?.[3] || null;
const ev = (events, action) => (events || []).find((x) => x.eventAction === action)?.eventDate || null;

// ---- normalisers (exported for tests) ----
export function normalizeDns(byType) {
  const records = {};
  for (const [type, j] of Object.entries(byType)) { const a = (j?.Answer || []).filter((r) => String(r.type) === String(DNS_NUM[type])).map((r) => String(r.data).replace(/^"|"$/g, '')); if (a.length) records[type] = a; }
  return { records, status: Object.values(byType).some((j) => j?.Status === 3) && !Object.keys(records).length ? 'NXDOMAIN' : 'ok' };
}
const DNS_NUM = { A: 1, NS: 2, CNAME: 5, SOA: 6, MX: 15, TXT: 16, AAAA: 28 };
export function normalizeRdap(j) {
  const reg = (j?.entities || []).find((e) => (e.roles || []).includes('registrar'));
  return { domain: (j?.ldhName || '').toLowerCase(), registrar: vcardFn(reg), created: ev(j?.events, 'registration'), updated: ev(j?.events, 'last changed'), expires: ev(j?.events, 'expiration'), status: j?.status || [], nameservers: (j?.nameservers || []).map((n) => (n.ldhName || '').toLowerCase()).filter(Boolean) };
}
export function normalizeCrt(rows, domain) {
  const subs = new Set(), issuers = {};
  let first = null, last = null;
  for (const r of rows || []) {
    for (const n of String(r.name_value || '').split('\n')) { const h = n.trim().toLowerCase().replace(/^\*\./, ''); if (h === domain || h.endsWith(`.${domain}`)) subs.add(h); }
    const iss = (String(r.issuer_name || '').match(/O=([^,]+)/)?.[1] || 'unknown').trim(); issuers[iss] = (issuers[iss] || 0) + 1;
    if (r.not_before && (!first || r.not_before < first)) first = r.not_before;
    if (r.not_before && (!last || r.not_before > last)) last = r.not_before;
  }
  return { certificates: (rows || []).length, subdomains: [...subs].sort().slice(0, 500), firstSeen: first, lastSeen: last, issuers: Object.entries(issuers).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n })) };
}
export function normalizeIpwho(j) {
  if (!j || j.success === false) return null;
  return { ip: j.ip, type: j.type, country: j.country, countryCode: j.country_code, region: j.region, city: j.city, lat: j.latitude, lon: j.longitude, asn: j.connection?.asn ?? null, org: j.connection?.org || null, isp: j.connection?.isp || null, timezone: j.timezone?.id || null };
}
export function normalizeIpapiCo(j) {
  if (!j || j.error) return null;
  return { ip: j.ip, type: net.isIPv6(j.ip) ? 'IPv6' : 'IPv4', country: j.country_name || null, countryCode: j.country_code || null, region: j.region || null, city: j.city || null, lat: j.latitude ?? null, lon: j.longitude ?? null, asn: Number(String(j.asn || '').replace(/^AS/i, '')) || null, org: j.org || null, isp: null, timezone: j.timezone || null };
}
export function normalizeRipe(j, kind) {
  const d = j?.data || {};
  return kind === 'asn' ? { asn: String(d.resource || ''), holder: d.holder || null, announced: !!d.announced, block: d.block?.name || null } : { resource: d.resource || null, announced: !!d.announced, asns: (d.asns || []).map((a) => ({ asn: `AS${a.asn}`, holder: a.holder || null })), block: d.block?.resource || null };
}
export function normalizeInternetDb(j) { return { found: true, ip: j.ip, ports: j.ports || [], hostnames: j.hostnames || [], tags: j.tags || [], vulns: j.vulns || [], cpes: (j.cpes || []).slice(0, 20) }; }
export function normalizeMac(j) { return { found: !!j?.found, prefix: j?.macPrefix || null, vendor: j?.company || null, country: j?.country || null, blockType: j?.blockType || null, randomised: !!j?.isRand, private: !!j?.isPrivate }; }
export function normalizeGithub(j) { return { login: j.login, name: j.name || null, company: j.company || null, location: j.location || null, bio: j.bio || null, blog: j.blog || null, repos: j.public_repos ?? null, followers: j.followers ?? null, following: j.following ?? null, created: j.created_at || null, url: (typeof j.html_url === 'string' && /^https:\/\/github\.com\//.test(j.html_url)) ? j.html_url : null, type: j.type || null }; }
export function normalizeMitreCve(j) {
  const cna = j?.containers?.cna || {};
  const m = (cna.metrics || []).map((x) => x.cvssV4_0 || x.cvssV3_1 || x.cvssV3_0 || x.cvssV2_0).find(Boolean);
  return { id: j?.cveMetadata?.cveId, state: j?.cveMetadata?.state, published: j?.cveMetadata?.datePublished || null, summary: (cna.descriptions || []).find((d) => d.lang?.startsWith('en'))?.value || null, cvss: m ? { score: m.baseScore, severity: m.baseSeverity, vector: m.vectorString } : null, products: (cna.affected || []).slice(0, 5).map((a) => `${a.vendor || ''} ${a.product || ''}`.trim()), references: (cna.references || []).slice(0, 6).map((r) => r.url) };
}
export function normalizeRoute(j) {
  const r = j?.response?.flightroute;
  if (!r) return null;
  const ap = (a) => a ? { name: a.name, iata: a.iata_code, icao: a.icao_code, city: a.municipality, country: a.country_name, lat: a.latitude, lon: a.longitude } : null;
  return { callsign: r.callsign, airline: r.airline?.name || null, origin: ap(r.origin), destination: ap(r.destination) };
}

export const TOOLS = {
  dns: { title: 'DNS records', source: 'Google Public DNS (DoH)', check: need.domain, async run(q, http) {
    const types = Object.keys(DNS_NUM);
    const res = await pool(types.map((t) => () => http.json(`https://dns.google/resolve?name=${encodeURIComponent(q)}&type=${t}`, { source: 'dns.google', retries: 0 })), 4);
    if (res.every((r) => r.status !== 'fulfilled')) throw res[0].reason;
    return normalizeDns(Object.fromEntries(types.map((t, i) => [t, res[i].status === 'fulfilled' ? res[i].value : null])));
  } },
  whois: { title: 'Domain registration (RDAP)', source: 'rdap.org', check: need.domain, async run(q, http) { try { return normalizeRdap(await http.json(`https://rdap.org/domain/${encodeURIComponent(q)}`, { source: 'rdap', anyPublicHost: true, maxBytes: 2 * 1048576 })); } catch (e) { if (notFound(e)) return { domain: q, registrar: null, created: null, updated: null, expires: null, status: [], nameservers: [], found: false }; throw e; } } },
  certs: { title: 'Certificate transparency (subdomains)', source: 'crt.sh', check: need.domain, async run(q, http) { return normalizeCrt(await http.json(`https://crt.sh/?q=${encodeURIComponent('%.' + q)}&output=json`, { source: 'crt.sh', timeoutMs: 25000, retries: 0 }), q); } },
  ip: { title: 'IP geolocation and network', source: 'ipwho.is (fallback ip-api.com)', check: need.ip, async run(q, http) {
    try { const r = normalizeIpwho(await http.json(`https://ipwho.is/${encodeURIComponent(q)}`, { source: 'ipwho.is', retries: 0 })); if (r) return r; } catch { /* fall through */ }
    const r = normalizeIpapiCo(await http.json(`https://ipapi.co/${encodeURIComponent(q)}/json/`, { source: 'ipapi.co', retries: 0, maxBytes: 1048576 }));
    if (!r) throw new UpstreamError('no geolocation provider could resolve that address', { source: 'ip' });
    return r;
  } },
  bgp: { title: 'ASN / prefix (BGP)', source: 'RIPEstat', check: need.asnOrIp, async run(q, http) { const asn = q.startsWith('AS'); return normalizeRipe(await http.json(`https://stat.ripe.net/data/${asn ? 'as-overview' : 'prefix-overview'}/data.json?resource=${encodeURIComponent(q)}`, { source: 'ripestat' }), asn ? 'asn' : 'prefix'); } },
  shodan: { title: 'Exposed services (InternetDB)', source: 'Shodan InternetDB', check: need.ip, async run(q, http) { try { return normalizeInternetDb(await http.json(`https://internetdb.shodan.io/${encodeURIComponent(q)}`, { source: 'internetdb', retries: 0 })); } catch (e) { if (notFound(e)) return { found: false, ip: q, ports: [], hostnames: [], tags: [], vulns: [], cpes: [] }; throw e; } } },
  mac: { title: 'MAC vendor', source: 'maclookup.app', check: need.mac, async run(q, http) { return normalizeMac(await http.json(`https://api.maclookup.app/v2/macs/${encodeURIComponent(q)}`, { source: 'maclookup' })); } },
  github: { title: 'GitHub public profile', source: 'GitHub API', check: need.github, async run(q, http) { try { return normalizeGithub(await http.json(`https://api.github.com/users/${encodeURIComponent(q)}`, { source: 'github', headers: { accept: 'application/vnd.github+json' } })); } catch (e) { if (notFound(e)) return { login: q, found: false }; throw e; } } },
  cve: { title: 'CVE record', source: 'MITRE CVE Services', check: need.cve, async run(q, http) { try { return normalizeMitreCve(await http.json(`https://cveawg.mitre.org/api/cve/${encodeURIComponent(q)}`, { source: 'mitre-cve' })); } catch (e) { if (notFound(e)) return { id: q, found: false }; throw e; } } },
};

/** /api/osint/<tool>?q=...  (passive third-party lookups only; nothing here scans or contacts the subject). */
export function osintRoutes(svc, ctx, osintCache, limiters) {
  const r = Router();
  r.use(['/osint', '/flight-route'], limiters.osintBurst, limiters.osintHourly);
  r.get('/osint', (req, res) => res.json({ tools: Object.entries(TOOLS).map(([id, t]) => ({ id, title: t.title, source: t.source, path: `/api/osint/${id}?q=` })) }));
  r.get('/osint/:tool', wrap(async (req, res) => {
    const tool = TOOLS[req.params.tool];
    if (!tool) throw new AppError(404, 'unknown_tool', 'Unknown tool. See /api/osint for the list.');
    strictQuery(req.query, ['q']);
    const q = tool.check(req.query.q);
    const got = await osintCache.get(`${req.params.tool}:${q}`, { ttlMs: 600000, staleMs: 6 * 3600e3, load: () => tool.run(q, ctx.http) });
    res.set('cache-control', 'private, no-store');
    res.json({ tool: req.params.tool, query: q, source: tool.source, stale: got.stale, result: got.value });
  }));
  r.get('/flight-route', wrap(async (req, res) => {
    strictQuery(req.query, ['callsign']);
    const cs = clean(req.query.callsign).toUpperCase();
    if (!/^[A-Z0-9]{2,8}$/.test(cs)) throw new AppError(400, 'bad_query', 'callsign must be 2-8 letters or digits, e.g. BAW117');
    const got = await osintCache.get(`route:${cs}`, { ttlMs: 3600e3, staleMs: 24 * 3600e3, load: async () => { try { return normalizeRoute(await ctx.http.json(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`, { source: 'adsbdb', retries: 0 })); } catch (e) { if (notFound(e)) return null; throw e; } } });
    res.set('cache-control', 'private, no-store');
    res.json({ callsign: cs, found: !!got.value, route: got.value, source: 'adsbdb.com' });
  }));
  return r;
}
