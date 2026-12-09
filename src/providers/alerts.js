import { ringCentroid } from '../lib/geo.js';
import { defaultProject, cleanText } from './common.js';
export function normalizeNws(json) {
  return (json?.features || []).flatMap((f) => {
    const p = f.properties || {}, g = f.geometry;
    const ring = g?.type === 'Polygon' ? g.coordinates?.[0] : g?.type === 'MultiPolygon' ? g.coordinates?.[0]?.[0] : null;
    const c = ringCentroid(ring);
    if (!c) return []; // zone-only alerts have no geometry: nothing to place on a map
    return [{ id: p.id || f.id, event: cleanText(p.event, 120), severity: cleanText(p.severity, 40), urgency: cleanText(p.urgency, 40), area: cleanText(p.areaDesc, 300), headline: cleanText(p.headline, 300), t: p.effective, until: p.expires || p.ends || null, lat: c.lat, lon: c.lon }];
  });
}
export function alerts(ctx) {
  return {
    id: 'alerts', title: 'Severe weather alerts', source: 'US National Weather Service', description: 'Active US alerts that carry geometry (United States only).', ttlSec: 180, staleSec: 3600, defaultLimit: 2000,
    async load() { return { items: normalizeNws(await ctx.http.json('https://api.weather.gov/alerts/active?status=actual&message_type=alert', { source: 'nws', headers: { accept: 'application/geo+json' } })), meta: { coverage: 'US' } }; },
    project: defaultProject,
  };
}
