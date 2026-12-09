import { inflateRawSync } from 'node:zlib';
import { UpstreamError } from '../lib/http.js';
import { defaultProject, round, safeHttpUrl, cleanText } from './common.js';
const LAST = 'https://data.gdeltproject.org/gdeltv2/lastupdate.txt';
const C = { id: 0, date: 1, code: 26, root: 28, quad: 29, gold: 30, sources: 32, articles: 33, tone: 34, name: 52, cc: 53, lat: 56, lon: 57, url: 60 };
const QUAD = { 1: 'Verbal cooperation', 2: 'Material cooperation', 3: 'Verbal conflict', 4: 'Material conflict' };

/** GDELT export archives hold one deflated entry: read the local header and inflate it (no ZIP library needed). */
export function unzipSingle(buf) {
  if (buf.length < 30 || buf.readUInt32LE(0) !== 0x04034b50) throw new UpstreamError('gdelt archive is not a ZIP file', { source: 'gdelt' });
  const method = buf.readUInt16LE(8), size = buf.readUInt32LE(18), start = 30 + buf.readUInt16LE(26) + buf.readUInt16LE(28);
  const end = size > 0 ? start + size : buf.indexOf('PK\x01\x02', start, 'binary');
  const body = buf.subarray(start, end > start ? end : undefined);
  return (method === 8 ? inflateRawSync(body) : body).toString('utf8');
}
export function parseGdeltExport(text, { minArticles = 2, cap = 3000 } = {}) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const c = line.split('\t');
    if (c.length < 58 || c[C.lat] === '' || c[C.lon] === '') continue;
    const lat = Number(c[C.lat]), lon = Number(c[C.lon]), articles = Number(c[C.articles]) || 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || articles < minArticles) continue;
    const d = c[C.date] || '';
    out.push({ id: c[C.id], lat, lon, name: cleanText(c[C.name], 120), cc: c[C.cc] || null, code: c[C.code], quad: Number(c[C.quad]), quadLabel: QUAD[Number(c[C.quad])] || null,
      goldstein: Number(c[C.gold]), tone: round(Number(c[C.tone]), 1), articles, sources: Number(c[C.sources]) || 0, url: safeHttpUrl(c[C.url]), date: d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null });
  }
  return out.sort((a, b) => b.articles - a.articles).slice(0, cap);
}
const earlier = (url, n) => {
  const m = url.match(/(\d{14})\.export\.CSV\.zip$/); if (!m) return null; const s = m[1];
  const t = Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12), +s.slice(12, 14)) - n * 900000, d = new Date(t), p = (x) => String(x).padStart(2, '0');
  return url.replace(m[1], `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`);
};
export function gdelt(ctx) {
  return {
    id: 'gdelt', title: 'World events (GDELT)', source: 'GDELT 2.0 Events', description: 'Geocoded news events from the latest 15-minute GDELT export, tagged cooperation vs conflict.', ttlSec: 900, staleSec: 6 * 3600, defaultLimit: 1500,
    async load() {
      const last = await ctx.http.text(LAST, { source: 'gdelt' });
      const first = last.split('\n').map((l) => l.trim().split(/\s+/)[2]).find((u) => u && u.includes('.export.CSV.zip'));
      if (!first) throw new UpstreamError('gdelt lastupdate listed no export file', { source: 'gdelt' });
      let lastErr;
      for (let back = 0; back < 3; back++) { // the newest file can lag: step back a window or two
        const url = (back ? earlier(first, back) : first).replace(/^http:/, 'https:');
        try { return { items: parseGdeltExport(unzipSingle(await ctx.http.buffer(url, { source: 'gdelt', timeoutMs: 30000, retries: 0, maxBytes: 30 * 1048576, heavy: true }))), meta: { window: url.match(/(\d{14})/)?.[1] || null } }; } catch (e) { lastErr = e; }
      }
      throw lastErr;
    },
    project: defaultProject,
  };
}
