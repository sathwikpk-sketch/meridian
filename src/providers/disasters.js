import { rssItems, decodeEntities, defaultProject, num, safeHttpUrl, cleanText } from './common.js';
const TYPES = { EQ: 'earthquake', TC: 'cyclone', FL: 'flood', VO: 'volcano', WF: 'wildfire', DR: 'drought' };
/** GDACS (UN/EU Global Disaster Alert and Coordination System) RSS. Report links arrive XML-escaped and must be decoded. */
export function normalizeGdacs(xml) {
  return rssItems(xml).flatMap((it, i) => {
    const lat = num(Number(it.tag('geo:lat'))), lon = num(Number(it.tag('geo:long')));
    if (!it.title || it.tag('geo:lat') === null || lat === null || lon === null) return [];
    const code = it.tag('gdacs:eventtype') || '';
    return [{ id: it.tag('gdacs:eventid') ? `gdacs-${code}-${it.tag('gdacs:eventid')}` : `gdacs-${i}`, type: TYPES[code] || 'incident', alert: (it.tag('gdacs:alertlevel') || '').toLowerCase() || null,
      title: cleanText(decodeEntities(it.title), 300), lat, lon, t: it.date && !Number.isNaN(Date.parse(it.date)) ? new Date(it.date).toISOString() : null, link: safeHttpUrl(it.link) }];
  });
}
export function disasters(ctx) {
  return {
    id: 'disasters', title: 'Disaster alerts', source: 'GDACS (UN / EU)', description: 'Global disaster alerts: earthquakes, cyclones, floods, volcanoes, wildfires, droughts.', ttlSec: 600, staleSec: 6 * 3600, defaultLimit: 2000,
    async load() { return { items: normalizeGdacs(await ctx.http.text('https://www.gdacs.org/xml/rss.xml', { source: 'gdacs' })), meta: {} }; },
    project: defaultProject,
  };
}
