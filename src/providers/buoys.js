import { defaultProject, num, cleanText } from './common.js';

export function normalizeNDBC(text) {
  const lines = String(text || '').split(/\r?\n/);
  const items = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const c = t.split(/\s+/);
    if (c.length < 18) continue;
    const lat = num(c[1]), lon = num(c[2]);
    if (lat === null || lon === null) continue;
    const yy = Number(c[3]), mm = Number(c[4]), dd = Number(c[5]), hh = Number(c[6]), mn = Number(c[7]);
    const iso = Number.isFinite(yy) && Number.isFinite(mm) && Number.isFinite(dd)
      ? new Date(Date.UTC(yy, mm - 1, dd, Number.isFinite(hh) ? hh : 0, Number.isFinite(mn) ? mn : 0)).toISOString()
      : null;
    items.push({
      id: cleanText(c[0], 20),
      name: `Buoy ${cleanText(c[0], 20)}`,
      lat,
      lon,
      windMs: c[9] === 'MM' ? null : num(c[9]),
      waveM: c[11] === 'MM' ? null : num(c[11]),
      waterC: c[17] === 'MM' ? null : num(c[17]),
      t: iso,
    });
  }
  return items;
}

export function buoys(ctx) {
  return {
    id: 'buoys', title: 'Ocean buoys', source: 'NOAA NDBC', description: 'Live marine weather & wave buoys.', ttlSec: 300, staleSec: 3600, defaultLimit: 2000,
    async load() {
      const text = await ctx.http.text('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt', { source: 'ndbc' });
      return { items: normalizeNDBC(text) };
    },
    project: defaultProject,
  };
}
