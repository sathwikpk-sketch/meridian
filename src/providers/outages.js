import { COUNTRY_CENTROIDS } from '../data/countryCentroids.js';
import { defaultProject } from './common.js';
/** Georgia Tech IODA: country-level internet outage events in the last 24 h. Placed at the country centroid, spread so they do not stack. */
export function normalizeIoda(json) {
  return (json?.data || []).flatMap((e, i) => {
    const code = String(e.location || '').split('/')[1];
    const c = COUNTRY_CENTROIDS[code];
    if (!c) return [];
    return [{ id: `ioda-${code}-${i}`, cc: code, lat: c[1] + ((((i * 251.3) % 200) - 100) / 100) * 2, lon: c[0] + ((((i * 137.5) % 200) - 100) / 100) * 2, score: e.score || 0, level: e.severity || 'unknown', from: e.start ? new Date(e.start * 1000).toISOString() : null, until: e.start ? new Date((e.start + (e.duration || 0)) * 1000).toISOString() : null, datasource: String(e.datasource || '').replace(/_/g, ' ') }];
  });
}
export function outages(ctx) {
  return {
    id: 'outages', title: 'Internet outages', source: 'Georgia Tech IODA', description: 'Country-level internet disruptions detected in the last 24 hours.', ttlSec: 600, staleSec: 6 * 3600, defaultLimit: 500,
    async load() {
      const now = Math.floor(ctx.now() / 1000);
      return { items: normalizeIoda(await ctx.http.json(`https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from=${now - 86400}&until=${now}&entityType=country&limit=200`, { source: 'ioda' })), meta: {} };
    },
    project: defaultProject,
  };
}
