import { ringCentroid } from '../lib/geo.js';
import { defaultProject, num, safeHttpUrl, cleanText } from './common.js';
export function normalizeEonet(json) {
  return (json?.events || []).flatMap((e) => {
    const g = [...(e.geometry || [])].pop();
    if (!g) return [];
    let lat, lon;
    if (g.type === 'Point' && Array.isArray(g.coordinates)) { lon = g.coordinates[0]; lat = g.coordinates[1]; }
    else if (g.type === 'Polygon') { const c = ringCentroid(g.coordinates?.[0]); if (c) { lat = c.lat; lon = c.lon; } }
    if (num(lat) === null || num(lon) === null) return [];
    return [{ id: e.id, title: cleanText(e.title, 200), cat: e.categories?.[0]?.id || null, catTitle: e.categories?.[0]?.title || null, lat, lon, t: g.date || null, link: safeHttpUrl(e.sources?.[0]?.url) || safeHttpUrl(e.link) }];
  });
}
export function events(ctx) {
  return {
    id: 'events', title: 'Natural events', source: 'NASA EONET', description: 'Open natural events: storms, volcanoes, floods, wildfires and more.', ttlSec: 900, staleSec: 6 * 3600, defaultLimit: 2000,
    async load() { return { items: normalizeEonet(await ctx.http.json('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300', { source: 'nasa-eonet' })), meta: {} }; },
    project: defaultProject,
  };
}
