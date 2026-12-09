import { inBBox } from '../lib/geo.js';
/** Default query handling for any layer whose items carry lat/lon: bbox filter, then limit. */
export function defaultProject(data, { bbox, limit }) {
  let items = data.items;
  if (bbox) items = items.filter((i) => inBBox(bbox, i.lat, i.lon));
  return { items: items.slice(0, limit), total: items.length };
}
export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const round = (v, d = 1) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
/** Run async tasks with a concurrency cap; never rejects (returns settled results). */
export async function pool(tasks, limit = 4) {
  const out = new Array(tasks.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (i < tasks.length) {
      const k = i++;
      try { out[k] = { status: 'fulfilled', value: await tasks[k]() }; } catch (reason) { out[k] = { status: 'rejected', reason }; }
    }
  }));
  return out;
}
export const decodeEntities = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&');
export const stripTags = (s) => decodeEntities(String(s ?? '').replace(/<!\[CDATA\[|\]\]>/g, '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (item, name) => {
  const low = item.toLowerCase();
  const openPrefix = `<${name.toLowerCase()}`;
  const start = low.indexOf(openPrefix);
  if (start === -1) return null;
  const gt = item.indexOf('>', start + openPrefix.length);
  if (gt === -1) return null;
  const closeTag = `</${name.toLowerCase()}>`;
  const end = low.indexOf(closeTag, gt + 1);
  if (end === -1) return null;
  return item.slice(gt + 1, end).replace(/^<!\[CDATA\[|\]\]>$/g, '');
};
/** Splits RSS/Atom XML into entries without a DOM (feeds are simple; ReDoS-safe split instead of one giant regex). */
export function rssItems(xml) {
  const parts = String(xml).split(/<(?:item|entry)[\s>]/i).slice(1);
  return parts.map((raw) => {
    const body = raw.split(/<\/(?:item|entry)>/i)[0];
    const link = tag(body, 'link') || body.match(/<link[^>]*href="([^"]+)"/i)?.[1] || null;
    return { body, title: tag(body, 'title'), link: link ? decodeEntities(link.trim()) : null, date: tag(body, 'pubDate') || tag(body, 'published') || tag(body, 'updated') || tag(body, 'dc:date'), desc: tag(body, 'description') || tag(body, 'summary'), tag: (n) => tag(body, n) };
  });
}

/** Only absolute http(s) URLs survive (no javascript:, data:, file:, credentials, or absurd lengths). Everything else becomes null. */
export function safeHttpUrl(u) {
  if (typeof u !== 'string' || u.length > 2048) return null;
  try { const x = new URL(u.trim()); return (x.protocol === 'https:' || x.protocol === 'http:') && !x.username && !x.password ? x.href : null; } catch { return null; }
}
/** Removes control characters and caps length. Output is still treated as untrusted text by the UI (rendered with textContent). */
export function cleanText(s, max = 300) {
  if (s === null || s === undefined) return null;
  // eslint-disable-next-line no-control-regex -- stripping control characters is the purpose of this line
  const t = String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}
