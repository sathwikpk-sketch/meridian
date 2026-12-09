import { rssItems, stripTags, pool, safeHttpUrl, cleanText } from './common.js';
import { UpstreamError } from '../lib/http.js';
export const FEEDS = [['BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml'], ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml'], ['DW', 'https://rss.dw.com/rdf/rss-en-all'], ['France 24', 'https://www.france24.com/en/rss'], ['Anadolu Agency', 'https://www.aa.com.tr/en/rss/default'], ['Africanews', 'https://www.africanews.com/feed/rss']];
export function normalizeFeed(xml, source) {
  return rssItems(xml).flatMap((it) => {
    const link = safeHttpUrl(it.link);
    if (!it.title || !link) return [];
    const d = it.date ? Date.parse(it.date) : NaN;
    return [{ id: link, title: cleanText(stripTags(it.title), 300), link, source, summary: it.desc ? cleanText(stripTags(it.desc), 240) : null, t: Number.isFinite(d) ? new Date(d).toISOString() : null }];
  });
}
export function news(ctx) {
  return {
    id: 'news', title: 'World news', source: 'BBC, Al Jazeera, DW, France 24, Anadolu, Africanews (RSS)', description: 'Headlines from public RSS feeds. Outlets differ in ownership and editorial line: read across them.', geo: false, ttlSec: 600, staleSec: 6 * 3600, defaultLimit: 120,
    async load() {
      const res = await pool(FEEDS.map(([name, url]) => async () => normalizeFeed(await ctx.http.text(url, { source: `rss:${name}`, retries: 0 }), name)), 4);
      const sources = {}, seen = new Set(), items = [];
      res.forEach((r, i) => { sources[FEEDS[i][0]] = r.status === 'fulfilled' ? r.value.length : `error: ${r.reason?.message}`; if (r.status === 'fulfilled') for (const it of r.value) if (!seen.has(it.id)) { seen.add(it.id); items.push(it); } });
      if (!items.length) throw new UpstreamError('no news feed answered', { source: 'rss' });
      items.sort((a, b) => (b.t || '').localeCompare(a.t || ''));
      return { items, meta: { sources } };
    },
    project: (data, { limit }) => ({ items: data.items.slice(0, limit), total: data.items.length }),
  };
}
