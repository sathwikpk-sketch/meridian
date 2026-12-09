import { AppError } from './errors.js';
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const rad = (d) => (d * Math.PI) / 180;

/** Parses "minLon,minLat,maxLon,maxLat". minLon > maxLon means the box crosses the antimeridian. */
export function parseBBox(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  const p = String(raw).split(',').map((s) => (s.trim() === '' ? NaN : Number(s)));
  const bad = () => new AppError(400, 'bad_bbox', 'bbox must be four numbers: minLon,minLat,maxLon,maxLat (lon -180..180, lat -90..90, south < north)');
  if (p.length !== 4 || p.some((n) => !Number.isFinite(n))) throw bad();
  const [w, s, e, n] = p;
  if (w < -180 || e > 180 || w > 180 || e < -180 || s < -90 || n > 90 || s >= n) throw bad();
  return { w, s, e, n };
}
export function inBBox(b, lat, lon) {
  if (lat < b.s || lat > b.n) return false;
  return b.w <= b.e ? lon >= b.w && lon <= b.e : lon >= b.w || lon <= b.e;
}
export function haversineKm(lat1, lon1, lat2, lon2) {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Mean of a polygon ring's vertices: good enough for placing a label. */
export function ringCentroid(ring) {
  if (!Array.isArray(ring) || !ring.length) return null;
  let x = 0, y = 0, k = 0;
  for (const pt of ring) {
    if (Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) { x += pt[0]; y += pt[1]; k++; }
  }
  return k ? { lon: x / k, lat: y / k } : null;
}
