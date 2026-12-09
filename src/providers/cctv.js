import { defaultProject, num, pool, safeHttpUrl, cleanText } from './common.js';
import { UpstreamError } from '../lib/http.js';

export function normalizeTfl(json) {
  return (Array.isArray(json) ? json : []).flatMap((c) => {
    if (num(c.lat) === null || num(c.lon) === null) return [];
    const prop = (k) => c.additionalProperties?.find((p) => p.key === k)?.value || null;
    return [{ id: `tfl:${c.id}`, name: c.commonName, lat: c.lat, lon: c.lon, img: prop('imageUrl'), video: prop('videoUrl'), src: 'TfL' }];
  });
}
/** Caltrans publishes every highway camera through one ArcGIS FeatureServer query. */
export function normalizeCaltransArcgis(json) {
  return (json?.features || []).flatMap((f) => {
    const p = f.attributes || {};
    const lat = Number(p.latitude), lon = Number(p.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !p.currentImageURL) return [];
    return [{ id: `caltrans:${p.OBJECTID}`, name: p.locationName || null, place: p.nearbyPlace || p.county || null, lat, lon, img: p.currentImageURL, video: null, src: 'Caltrans' }];
  });
}
/** The "511" platform used by Ontario and Alberta (field names are capitalised by MTO, lower-case elsewhere). */
export function normalize511(json, src) {
  return (Array.isArray(json) ? json : []).flatMap((c) => {
    const lat = Number(c.Latitude ?? c.latitude), lon = Number(c.Longitude ?? c.longitude);
    const views = c.Views || c.views || [];
    const view = views.find((v) => v.Status === 'Enabled') || views[0];
    const img = view?.Url || view?.url || null;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !img) return [];
    return [{ id: `${src}:${c.Id ?? c.id}`, name: c.Location || c.Roadway || null, lat, lon, img, video: null, src }];
  });
}
export function normalizeSingapore(json) {
  return (json?.items?.[0]?.cameras || []).flatMap((c) => {
    const lat = Number(c.location?.latitude), lon = Number(c.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !c.image) return [];
    return [{ id: `lta:${c.camera_id}`, name: `Camera ${c.camera_id}`, lat, lon, img: c.image, video: null, src: 'LTA Singapore' }];
  });
}
export function normalizeOttawa(json) {
  return (Array.isArray(json) ? json : []).flatMap((c) => {
    const lat = Number(c.latitude), lon = Number(c.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    return [{ id: `ottawa:${c.id}`, name: c.description || 'Ottawa traffic camera', lat, lon, img: `https://traffic.ottawa.ca/map/camera?id=${c.number || c.id}`, video: null, src: 'City of Ottawa' }];
  });
}
const SOURCES = [
  ['tfl', 'https://api.tfl.gov.uk/Place/Type/JamCam', normalizeTfl],
  ['caltrans', 'https://caltrans-gis.dot.ca.gov/arcgis/rest/services/CHhighway/CCTV/FeatureServer/0/query?where=1%3D1&outFields=*&f=json', normalizeCaltransArcgis],
  ['ontario', 'https://511on.ca/api/v2/get/cameras', (j) => normalize511(j, '511 Ontario')],
  ['alberta', 'https://511.alberta.ca/api/v2/get/cameras', (j) => normalize511(j, '511 Alberta')],
  ['singapore', 'https://api.data.gov.sg/v1/transport/traffic-images', normalizeSingapore],
  ['ottawa', 'https://traffic.ottawa.ca/beta/camera_list', normalizeOttawa],
];
/** Final gate for camera records: image/video must be real http(s) URLs; names are cleaned. */
export function cleanCams(list) {
  return list.flatMap((c) => { const img = safeHttpUrl(c.img); if (!img) return []; return [{ ...c, img, video: safeHttpUrl(c.video), name: cleanText(c.name, 120), place: cleanText(c.place, 120) }]; });
}
export function cctv(ctx) {
  return {
    id: 'cctv', title: 'Public cameras', source: 'TfL, Caltrans, 511 Ontario/Alberta, LTA Singapore, City of Ottawa', description: 'Public traffic cameras. Each source fails independently; sources that answer with 4xx are not retried.', ttlSec: 600, staleSec: 6 * 3600, defaultLimit: 5000,
    async load() {
      const res = await pool(SOURCES.map(([name, url, norm]) => async () => norm(await ctx.http.json(url, { source: name, retries: 0, timeoutMs: 9000, maxBytes: 20 * 1048576 }))), 6);
      const items = [], sources = {};
      res.forEach((r, i) => { const clean = r.status === 'fulfilled' ? cleanCams(r.value) : []; sources[SOURCES[i][0]] = r.status === 'fulfilled' ? clean.length : `error: ${r.reason?.code || 'failed'}`; items.push(...clean); });
      if (!items.length) throw new UpstreamError('no camera source answered', { source: 'cctv' });
      return { items, meta: { sources } };
    },
    project: defaultProject,
  };
}
