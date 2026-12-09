import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/mock/fixtures.js';
import { normalizeDns, normalizeRdap, normalizeCrt, normalizeIpwho, normalizeIpapiCo, normalizeRipe, normalizeInternetDb, normalizeMac, normalizeGithub, normalizeMitreCve, normalizeRoute } from '../src/routes/osint.js';
import { createMockFetch } from '../src/mock/upstream.js';
import { startApp, resp } from './helpers.js';

const json = (r) => r.json();
test('osint normalisers', () => {
  const dns = normalizeDns({ A: F.osint.dns('A'), MX: F.osint.dns('MX'), TXT: F.osint.dns('TXT'), AAAA: { Status: 0 } });
  assert.deepEqual(dns.records.A, ['93.184.216.34']); assert.equal(dns.records.TXT[0], 'v=spf1 -all'); assert.ok(!dns.records.AAAA);
  assert.equal(normalizeDns({ A: { Status: 3 } }).status, 'NXDOMAIN');
  const w = normalizeRdap(F.osint.rdap);
  assert.equal(w.domain, 'example.com'); assert.match(w.registrar, /RESERVED/); assert.equal(w.expires, '2027-08-13T04:00:00Z'); assert.deepEqual(w.nameservers, ['a.iana-servers.net']);
  const c = normalizeCrt(F.osint.crt, 'example.com');
  assert.deepEqual(c.subdomains, ['api.example.com', 'example.com', 'www.example.com']); assert.equal(c.certificates, 2); assert.equal(c.issuers.length, 2);
  assert.equal(normalizeIpwho(F.osint.ipwho).asn, 15169); assert.equal(normalizeIpwho({ success: false }), null);
  assert.equal(normalizeIpapiCo({ ip: '8.8.8.8', asn: 'AS15169', latitude: 1, longitude: 2, country_name: 'US' }).asn, 15169); assert.equal(normalizeIpapiCo({ error: true }), null);
  assert.equal(normalizeRipe(F.osint.ripeAsn, 'asn').holder, 'CLOUDFLARENET - Cloudflare, Inc.'); assert.equal(normalizeRipe(F.osint.ripePrefix, 'prefix').asns[0].asn, 'AS13335');
  assert.deepEqual(normalizeInternetDb(F.osint.internetdb).ports, [53, 443]);
  assert.equal(normalizeMac(F.osint.mac).vendor, 'Cumulus Networks, Inc');
  const g = normalizeGithub(F.osint.github); assert.equal(g.login, 'octocat'); assert.ok(!('email' in g), 'email must never be passed through');
  const cve = normalizeMitreCve(F.osint.cve); assert.equal(cve.cvss.severity, 'CRITICAL'); assert.equal(cve.products[0], 'tukaani xz');
  assert.equal(normalizeRoute(F.osint.route).destination.iata, 'JFK'); assert.equal(normalizeRoute({ response: 'unknown callsign' }), null);
});
test('osint routes: every tool answers in mock mode', async (t) => {
  const s = await startApp({ env: { OSINT_PER_MIN: '1000' } }); t.after(s.close);
  const listing = await json(await s.get('/api/osint'));
  assert.equal(listing.tools.length, 9);
  const cases = { dns: 'example.com', whois: 'example.com', certs: 'example.com', ip: '8.8.8.8', bgp: 'AS13335', shodan: '8.8.8.8', mac: '44:38:39', github: 'octocat', cve: 'cve-2024-3094' };
  for (const [tool, q] of Object.entries(cases)) {
    const r = await s.get(`/api/osint/${tool}?q=${encodeURIComponent(q)}`);
    assert.equal(r.status, 200, `${tool}: ${await r.clone().text()}`);
    const b = await r.json(); assert.equal(b.tool, tool); assert.ok(b.result && typeof b.result === 'object');
  }
  assert.equal((await json(await s.get('/api/osint/bgp?q=1.1.1.1'))).result.asns[0].asn, 'AS13335');
  assert.equal((await json(await s.get('/api/osint/cve?q=cve-2024-3094'))).query, 'CVE-2024-3094');
  const fr = await json(await s.get('/api/flight-route?callsign=baw117'));
  assert.equal(fr.found, true); assert.equal(fr.route.origin.iata, 'LHR');
});
test('osint routes: strict input validation (no scanning of private space, no junk)', async (t) => {
  const s = await startApp({ env: { OSINT_PER_MIN: '1000' } }); t.after(s.close);
  for (const q of ['/api/osint/dns', '/api/osint/dns?q=', '/api/osint/dns?q=not a domain', '/api/osint/dns?q=localhost', '/api/osint/dns?q=a.b.c.d.e.f.g.h.i.j.k.l.m.n.o.p.q.r.s.t.u.v.w.x.y.z.1.2.3',
    '/api/osint/ip?q=127.0.0.1', '/api/osint/ip?q=10.0.0.5', '/api/osint/ip?q=192.168.1.1', '/api/osint/ip?q=169.254.169.254', '/api/osint/ip?q=::1', '/api/osint/shodan?q=nope', '/api/osint/mac?q=zz', '/api/osint/github?q=-bad-', '/api/osint/cve?q=CVE-1-2', '/api/osint/bgp?q=hello', '/api/flight-route?callsign=!!', '/api/flight-route'])
    assert.equal((await s.get(q)).status, 400, q);
  assert.equal((await s.get('/api/osint/nope?q=x')).status, 404);
});
test('osint: a 404 from a lookup is "not found", a 500 is a clean 503', async (t) => {
  const s1 = await startApp({ fetchImpl: createMockFetch({ 'internetdb.shodan.io': () => resp('x', 404), 'api.github.com': () => resp('x', 404) }) }); t.after(s1.close);
  assert.equal((await json(await s1.get('/api/osint/shodan?q=8.8.4.4'))).result.found, false);
  assert.equal((await json(await s1.get('/api/osint/github?q=ghost'))).result.found, false);
  const s2 = await startApp({ fetchImpl: async () => resp('boom', 500) }); t.after(s2.close);
  const r = await s2.get('/api/osint/dns?q=example.com');
  assert.equal(r.status, 503); assert.equal((await r.json()).error.code, 'upstream_unavailable');
});
test('osint: rate limited separately (configurable, 20/min by default)', async (t) => {
  const s = await startApp(); t.after(s.close);
  let last; for (let i = 0; i < 24; i++) last = await s.get('/api/osint/mac?q=44:38:39');
  assert.equal(last.status, 429);
});
