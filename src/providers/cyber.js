const sev = (m) => m?.cvssMetricV31?.[0]?.cvssData || m?.cvssMetricV40?.[0]?.cvssData || m?.cvssMetricV30?.[0]?.cvssData || m?.cvssMetricV2?.[0]?.cvssData || null;
export function normalizeNvd(json) {
  return (json?.vulnerabilities || []).map((v) => {
    const c = v.cve || {}, s = sev(c.metrics);
    return { id: c.id, published: c.published || null, severity: s?.baseSeverity || null, score: s?.baseScore ?? null, summary: (c.descriptions || []).find((d) => d.lang === 'en')?.value?.slice(0, 280) || null };
  }).filter((x) => x.id).sort((a, b) => (b.published || '').localeCompare(a.published || ''));
}
export function summariseFeodo(json) {
  const list = Array.isArray(json) ? json : [];
  const fam = {};
  for (const e of list) if (e.malware) fam[e.malware] = (fam[e.malware] || 0) + 1;
  return { activeC2: list.filter((e) => e.status === 'online').length, listed: list.length, topFamilies: Object.entries(fam).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, n]) => ({ name, n })) };
}
export function summariseKev(json) {
  const v = Array.isArray(json?.vulnerabilities) ? json.vulnerabilities : [];
  return { total: v.length, recent: [...v].sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded))).slice(0, 10).map((x) => ({ id: x.cveID, vendor: x.vendorProject, product: x.product, name: x.vulnerabilityName, added: x.dateAdded, ransomware: x.knownRansomwareCampaignUse === 'Known' })) };
}
export function cyber(ctx) {
  return {
    id: 'cyber', title: 'Cyber threats', source: 'NIST NVD, CISA KEV, abuse.ch Feodo Tracker', description: 'Recently published CVEs plus botnet C2 blocklist totals. No map position, so this layer is a list.', geo: false, ttlSec: 1800, staleSec: 12 * 3600, defaultLimit: 100,
    async load() {
      const end = new Date(ctx.now()), start = new Date(end.getTime() - 3 * 86400e3);
      const f = (d) => d.toISOString().replace('Z', '');
      const [nvd, feodo, kev] = await Promise.allSettled([
        ctx.http.json(`https://services.nvd.nist.gov/rest/json/cves/2.0?pubStartDate=${f(start)}&pubEndDate=${f(end)}&resultsPerPage=100`, { source: 'nvd', timeoutMs: 25000 }),
        ctx.http.json('https://feodotracker.abuse.ch/downloads/ipblocklist.json', { source: 'abuse.ch' }),
        ctx.http.json('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', { source: 'cisa-kev', timeoutMs: 20000 }),
      ]);
      if (nvd.status !== 'fulfilled' && feodo.status !== 'fulfilled' && kev.status !== 'fulfilled') throw nvd.reason;
      return { items: nvd.status === 'fulfilled' ? normalizeNvd(nvd.value) : [], meta: { botnets: feodo.status === 'fulfilled' ? summariseFeodo(feodo.value) : null, exploited: kev.status === 'fulfilled' ? summariseKev(kev.value) : null, partial: [nvd, feodo, kev].some((r) => r.status !== 'fulfilled') } };
    },
    project: (data, { limit }) => ({ items: data.items.slice(0, limit), total: data.items.length }),
  };
}
