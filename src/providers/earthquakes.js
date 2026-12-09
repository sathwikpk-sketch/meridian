import { defaultProject, num, safeHttpUrl, cleanText } from './common.js';
export function normalizeUSGS(json) {
  return (json?.features || []).flatMap((f) => {
    const c = f?.geometry?.coordinates, p = f?.properties || {};
    if (!Array.isArray(c) || num(c[0]) === null || num(c[1]) === null) return [];
    return [{ id: f.id, mag: num(p.mag), place: cleanText(p.place, 200), t: Number.isFinite(Number(p.time)) ? new Date(Number(p.time)).toISOString() : null, lat: c[1], lon: c[0], depth: num(c[2]), url: safeHttpUrl(p.url), tsunami: p.tsunami === 1, alert: p.alert || null, sig: num(p.sig) }];
  }).sort((a, b) => (b.t || '').localeCompare(a.t || ''));
}
export function earthquakes(ctx) {
  return {
    id: 'earthquakes', title: 'Earthquakes', source: 'USGS', description: 'Recent seismic events.', ttlSec: 120, staleSec: 3600, defaultLimit: 5000,
    async load() {
      const json = await ctx.http.json(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${ctx.cfg.earthquakeFeed}.geojson`, { source: 'usgs' });
      return { items: normalizeUSGS(json), meta: { feed: ctx.cfg.earthquakeFeed } };
    },
    project: defaultProject,
  };
}
