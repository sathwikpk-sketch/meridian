import { num } from './common.js';
import { UpstreamError } from '../lib/http.js';
const toIso = (t) => { if (!t) return null; const s = String(t).trim(); const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s.replace(' ', 'T') : `${s.replace(' ', 'T')}Z`); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
/** Kp from either NOAA layout: an array of objects (current) or an array of arrays with a header row (older). */
export function parseKp(json) {
  if (!Array.isArray(json) || !json.length) return null;
  if (Array.isArray(json[0])) {
    if (json.length < 2) return null;
    const head = json[0].map((h) => String(h).toLowerCase()), last = json[json.length - 1];
    const k = num(Number(last[head.indexOf('kp')]));
    return k === null ? null : { kp: k, kpTime: toIso(last[head.indexOf('time_tag')]) };
  }
  for (let i = json.length - 1; i >= 0; i--) { // newest row that actually carries a value
    const r = json[i] || {};
    const k = num(Number(r.Kp ?? r.kp ?? r.estimated_kp ?? r.kp_index));
    if (k !== null) return { kp: k, kpTime: toIso(r.time_tag) };
  }
  return null;
}
/** NOAA SWPC: Kp index + the G/S/R storm scales. One missing half is tolerated. */
export function normalizeSwpc(kpJson, scalesJson) {
  const k = parseKp(kpJson);
  const cur = scalesJson?.['0'] || null;
  const scale = (x) => (cur?.[x]?.Scale === undefined ? null : Number(cur[x].Scale));
  const g = scale('G'), s = scale('S'), r = scale('R');
  if (!k && g === null) return null;
  const kp = k?.kp ?? null;
  const level = Math.max(kp === null ? 0 : kp >= 8 ? 4 : kp >= 7 ? 3 : kp >= 6 ? 2 : kp >= 5 ? 1 : 0, g || 0, s || 0, r || 0);
  return { id: 'swpc', kp, kpTime: k?.kpTime ?? null, g, s, r, level: ['quiet', 'minor', 'moderate', 'strong', 'severe', 'extreme'][Math.min(5, level)] };
}
export function spaceWeather(ctx) {
  const get = (u) => ctx.http.json(u, { source: 'noaa-swpc' });
  return {
    id: 'spaceWeather', title: 'Space weather', source: 'NOAA SWPC', description: 'Geomagnetic activity (Kp) and NOAA storm scales.', geo: false, ttlSec: 300, staleSec: 6 * 3600, defaultLimit: 1,
    async load() {
      const [first, scales] = await Promise.allSettled([get('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'), get('https://services.swpc.noaa.gov/products/noaa-scales.json')]);
      let kp = first;
      if (!(kp.status === 'fulfilled' && parseKp(kp.value))) kp = await Promise.allSettled([get('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json')]).then((r) => r[0]); // backup feed
      const item = normalizeSwpc(kp.value, scales.value);
      if (!item) throw new UpstreamError(`noaa-swpc returned nothing usable (${kp.reason?.message || 'unrecognised format'})`, { source: 'noaa-swpc' });
      return { items: [item], meta: { partial: kp.status !== 'fulfilled' || scales.status !== 'fulfilled' } };
    },
    project: (data, { limit }) => ({ items: data.items.slice(0, limit), total: data.items.length }),
  };
}
