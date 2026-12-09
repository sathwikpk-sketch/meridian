import { parseCSV } from '../lib/csv.js';
import { defaultProject, num } from './common.js';
const PUBLIC_CSV = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv';
/** Keeps the strongest hotspot per ~0.2 degree cell, drops low-confidence detections, caps the payload. */
export function normalizeFirms(csv, cap = 6000) {
  const cells = new Map();
  for (const r of parseCSV(csv)) {
    const lat = num(Number(r.latitude)), lon = num(Number(r.longitude));
    if (lat === null || lon === null) continue;
    const conf = String(r.confidence || '').toLowerCase();
    if (conf === 'l' || conf === 'low') continue;
    const frp = Number(r.frp);
    const key = `${Math.round(lat * 5)},${Math.round(lon * 5)}`;
    const prev = cells.get(key);
    if (!prev || (Number.isFinite(frp) && frp > prev.frp)) {
      const hhmm = String(r.acq_time || '0000').padStart(4, '0');
      cells.set(key, { id: key, lat, lon, frp: Number.isFinite(frp) ? frp : 0, conf, sat: r.satellite || null, t: r.acq_date ? `${r.acq_date}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00Z` : null });
    }
  }
  return [...cells.values()].sort((a, b) => b.frp - a.frp).slice(0, cap);
}
export function fires(ctx) {
  return {
    id: 'fires', title: 'Wildfires', source: 'NASA FIRMS (VIIRS)', description: 'Active fire hotspots from the last 24 hours, de-duplicated by grid cell.', ttlSec: 900, staleSec: 6 * 3600, defaultLimit: 6000,
    async load() {
      const key = ctx.cfg.keys.firms;
      const url = key ? `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(key)}/VIIRS_SNPP_NRT/world/1` : PUBLIC_CSV;
      return { items: normalizeFirms(await ctx.http.text(url, { source: 'nasa-firms', timeoutMs: 40000, maxBytes: 80 * 1048576, heavy: true })), meta: { keyed: !!key } };
    },
    project: defaultProject,
  };
}
