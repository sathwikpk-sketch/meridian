import { AppError } from './errors.js';

/** Query-string validation: unknown parameters, repeated parameters and over-long values are rejected, not ignored. */
export function strictQuery(query, allowed) {
  for (const [k, v] of Object.entries(query)) {
    if (!allowed.includes(k)) throw new AppError(400, 'unknown_parameter', `Unknown query parameter "${String(k).slice(0, 40)}". Allowed: ${allowed.join(', ') || 'none'}.`);
    if (typeof v !== 'string') throw new AppError(400, 'bad_parameter', `Parameter "${k}" must appear once and be plain text.`);
    if (v.length > 200) throw new AppError(400, 'bad_parameter', `Parameter "${k}" is too long.`);
  }
}
export function intParam(raw, { name, min, max, def }) {
  if (raw === undefined) return def;
  if (!/^\d{1,6}$/.test(raw)) throw new AppError(400, 'bad_parameter', `${name} must be an integer between ${min} and ${max}.`);
  const n = Number(raw);
  if (n < min || n > max) throw new AppError(400, 'bad_parameter', `${name} must be an integer between ${min} and ${max}.`);
  return n;
}
export const isFiniteNum = (n) => typeof n === 'number' && Number.isFinite(n);
export const validCoord = (lat, lon) => isFiniteNum(lat) && isFiniteNum(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
/** ISO timestamp in a sane window, else null. Rejects the year 1970, the year 2099 and anything more than a day in the future. */
export function sane(t, now = Date.now()) {
  if (t === null || t === undefined || t === '') return null;
  const ms = typeof t === 'number' ? t : Date.parse(t);
  return Number.isFinite(ms) && ms > Date.UTC(1990, 0, 1) && ms < now + 86400e3 ? new Date(ms).toISOString() : null;
}
const TIME_KEYS = ['t', 'from', 'until', 'published', 'added', 'kpTime', 'start', 'end'];
/**
 * Post-normalisation gate for every layer: drops records with impossible coordinates, de-duplicates by id,
 * nulls non-finite numbers and implausible timestamps. Returns the clean items plus counts for transparency.
 */
export function cleanItems(items, { geo = true, now = Date.now() } = {}) {
  const seen = new Set();
  const out = [];
  let invalid = 0, duplicate = 0;
  for (const it of items) {
    if (!it || typeof it !== 'object') { invalid++; continue; }
    if (geo && !validCoord(it.lat, it.lon)) { invalid++; continue; }
    if (it.id !== undefined && it.id !== null) { const key = String(it.id); if (seen.has(key)) { duplicate++; continue; } seen.add(key); }
    for (const [k, v] of Object.entries(it)) {
      if (typeof v === 'number' && !Number.isFinite(v)) it[k] = null;
      else if (TIME_KEYS.includes(k) && typeof v === 'string') it[k] = sane(v, now);
    }
    out.push(it);
  }
  return { items: out, invalid, duplicate };
}
