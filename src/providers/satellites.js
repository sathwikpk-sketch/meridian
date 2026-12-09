import * as sat from 'satellite.js';
import { inBBox } from '../lib/geo.js';
import { round, pool } from './common.js';
import { UpstreamError } from '../lib/http.js';

const CELESTRAK = 'https://celestrak.org/NORAD/elements/gp.php';
export function parseTLE(text) {
  const lines = String(text).split(/\r?\n/).map((s) => s.trimEnd()).filter(Boolean);
  const out = [];
  for (let i = 0; i + 2 < lines.length;) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) { out.push({ name: lines[i].trim(), l1: lines[i + 1], l2: lines[i + 2] }); i += 3; } else i++;
  }
  return out;
}
export function buildElements(tleList, group) {
  const out = [];
  for (const t of tleList) {
    try {
      const rec = sat.twoline2satrec(t.l1, t.l2);
      if (rec.error) continue;
      out.push({ id: Number(t.l1.slice(2, 7)), name: t.name, group, rec });
    } catch { /* skip malformed element sets */ }
  }
  return out;
}
export function positions(elements, date) {
  const gmst = sat.gstime(date);
  const out = [];
  for (const e of elements) {
    try {
      const pv = sat.propagate(e.rec, date);
      if (!pv.position || typeof pv.position === 'boolean') continue;
      const gd = sat.eciToGeodetic(pv.position, gmst);
      const v = pv.velocity;
      out.push({ id: e.id, name: e.name, grp: e.group, lat: round(sat.degreesLat(gd.latitude), 3), lon: round(sat.degreesLong(gd.longitude), 3), alt: round(gd.height, 1), spd: v ? round(Math.hypot(v.x, v.y, v.z), 2) : null });
    } catch { /* decayed or invalid: skip */ }
  }
  return out;
}
/** Upcoming passes of one satellite over an observer. Elevation threshold in degrees. */
export function passes(element, lat, lon, from, { hours = 24, minElevation = 10, stepSec = 20, max = 3 } = {}) {
  const obs = { latitude: sat.degreesToRadians(lat), longitude: sat.degreesToRadians(lon), height: 0 };
  const out = [];
  let cur = null;
  for (let t = from.getTime(); t < from.getTime() + hours * 3600e3 && out.length < max; t += stepSec * 1000) {
    const d = new Date(t);
    let el = -90;
    try {
      const pv = sat.propagate(element.rec, d);
      if (pv.position && typeof pv.position !== 'boolean') {
        const ecf = sat.eciToEcf(pv.position, sat.gstime(d));
        el = sat.radiansToDegrees(sat.ecfToLookAngles(obs, ecf).elevation);
      }
    } catch { /* ignore a bad step */ }
    if (el >= minElevation) {
      if (!cur) cur = { start: d, end: d, max: el };
      cur.end = d;
      cur.max = Math.max(cur.max, el);
    } else if (cur) {
      out.push({ start: cur.start.toISOString(), end: cur.end.toISOString(), maxElevationDeg: Math.round(cur.max), durationMin: Math.max(1, Math.round((cur.end - cur.start) / 60000)) });
      cur = null;
    }
  }
  return out;
}

export function satellites(ctx) {
  return {
    id: 'satellites', title: 'Satellites', source: 'CelesTrak (SGP4 via satellite.js)', description: 'Orbital objects; positions are computed fresh on every request from cached orbital elements.',
    ttlSec: 6 * 3600, staleSec: 5 * 86400, defaultLimit: 5000,
    async load() {
      const groups = ctx.cfg.satelliteGroups;
      const res = await pool(groups.map((g) => async () => buildElements(parseTLE(await ctx.http.text(`${CELESTRAK}?GROUP=${encodeURIComponent(g)}&FORMAT=tle`, { source: 'celestrak', retries: 0, maxBytes: 8 * 1048576 })), g)), 3);
      const byId = new Map();
      const status = {};
      res.forEach((r, i) => {
        status[groups[i]] = r.status === 'fulfilled' ? r.value.length : `error: ${r.reason?.message}`;
        if (r.status === 'fulfilled') for (const e of r.value) if (!byId.has(e.id)) byId.set(e.id, e);
      });
      if (!byId.size) throw new UpstreamError('celestrak returned no usable element sets', { source: 'celestrak' });
      const els = [...byId.values()];
      const epochMs = (e) => { const y = e.rec.epochyr; return Date.UTC(y < 57 ? 2000 + y : 1900 + y, 0, 1) + (e.rec.epochdays - 1) * 86400000; };
      const ages = els.map((e) => (ctx.now() - epochMs(e)) / 86400000).filter(Number.isFinite).sort((a, b) => a - b);
      const median = ages.length ? Math.round(ages[Math.floor(ages.length / 2)] * 10) / 10 : null;
      return { elements: els, items: [], meta: { groups: status, elementAgeDaysMedian: median, elementAgeDaysMax: ages.length ? Math.round(ages[ages.length - 1] * 10) / 10 : null, partial: median !== null && median > 14 } };
    },
    project(data, { bbox, limit, now }) {
      let items = positions(data.elements, now);
      if (bbox) items = items.filter((i) => inBBox(bbox, i.lat, i.lon));
      return { items: items.slice(0, limit), total: items.length, meta: { computedAt: now.toISOString(), positionsAreEstimates: true } };
    },
  };
}
