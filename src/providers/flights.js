import { UpstreamError } from '../lib/http.js';
import { defaultProject, num, round, pool } from './common.js';

const OPENSKY = 'https://opensky-network.org/api/states/all';
const TOKEN_URL = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';
const ADSB = 'https://api.adsb.lol/v2';
const FT = 0.3048, KT = 0.514444;
// Busy airspace used by the keyless fallback (adsb.lol only answers "near this point").
const HUBS = [[51.5, -0.5], [49, 2.5], [50, 8.5], [55.9, 37.4], [40.6, -73.8], [33.9, -118.4], [41.9, -87.9], [33.6, -84.4], [37.6, -122.4], [47.4, -122.3],
  [25.25, 55.4], [28.5, 77.1], [19.1, 72.9], [1.36, 103.99], [35.5, 139.8], [37.5, 126.5], [22.3, 114.2], [-33.9, 151.2], [-23.4, -46.5], [19.4, -99.1], [-26.1, 28.2], [30.1, 31.4]];

/** OpenSky state vectors: array-of-arrays. Index map: https://openskynetwork.github.io/opensky-api/rest.html */
export function normalizeOpenSky(json) {
  return (json?.states || []).flatMap((s) => {
    const lat = num(s[6]), lon = num(s[5]);
    if (lat === null || lon === null) return [];
    return [{ id: s[0], cs: (s[1] || '').trim() || null, cc: s[2] || null, lat, lon, alt: num(s[13]) ?? num(s[7]), spd: num(s[9]), hdg: num(s[10]), vr: num(s[11]), gnd: !!s[8], sq: s[14] || null, src: 'opensky' }];
  });
}
/** adsb.lol (readsb format). Altitudes arrive in feet, speed in knots: converted to metres and m/s. */
export function normalizeAdsb(json, forceMil = false) {
  return (json?.ac || []).flatMap((a) => {
    const lat = num(a.lat), lon = num(a.lon);
    if (lat === null || lon === null || !a.hex) return [];
    const gnd = a.alt_baro === 'ground';
    const alt = gnd ? 0 : num(a.alt_baro);
    return [{ id: String(a.hex).toLowerCase(), cs: (a.flight || '').trim() || null, cc: null, lat, lon, alt: alt === null ? null : Math.round(alt * FT),
      spd: num(a.gs) === null ? null : round(a.gs * KT), hdg: num(a.track), vr: num(a.baro_rate) === null ? null : round((a.baro_rate * FT) / 60), gnd,
      sq: a.squawk || null, type: a.t || null, reg: a.r || null, mil: forceMil || (Number(a.dbFlags) & 1) === 1, src: 'adsb.lol' }];
  });
}

export function flights(ctx) {
  let token = null;
  async function bearer() {
    const { openskyId: id, openskySecret: secret } = ctx.cfg.keys;
    if (!id || !secret) return null;
    if (token && token.exp > ctx.now() + 30000) return token.value;
    const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }).toString();
    const j = await ctx.http.json(TOKEN_URL, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' }, source: 'opensky-auth', retries: 0 });
    if (!j?.access_token) throw new UpstreamError('opensky-auth returned no token', { source: 'opensky-auth' });
    token = { value: j.access_token, exp: ctx.now() + (Number(j.expires_in) || 1800) * 1000 };
    return token.value;
  }
  async function viaOpenSky() {
    const t = await bearer().catch(() => null); // bad credentials must not take the layer down: fall back to anonymous
    const json = await ctx.http.json(OPENSKY, { source: 'opensky', maxBytes: 30 * 1048576, heavy: true, headers: t ? { authorization: `Bearer ${t}` } : {} });
    return { items: normalizeOpenSky(json), meta: { source: 'opensky', authenticated: !!t, snapshot: json?.time ? new Date(json.time * 1000).toISOString() : null } };
  }
  async function viaAdsb() {
    const results = await pool(HUBS.map(([la, lo]) => () => ctx.http.json(`${ADSB}/point/${la}/${lo}/250`, { source: 'adsb.lol', retries: 0, maxBytes: 4 * 1048576 })), 4);
    const seen = new Map();
    let ok = 0;
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      ok++;
      for (const a of normalizeAdsb(r.value)) seen.set(a.id, a);
    }
    if (!ok) throw new UpstreamError('adsb.lol unavailable for every hub', { source: 'adsb.lol' });
    return { items: [...seen.values()], meta: { source: 'adsb.lol', coverage: `${ok}/${HUBS.length} regional hubs (not global)`, partial: true } };
  }
  return {
    id: 'flights', title: 'Aircraft', source: 'OpenSky Network (fallback: adsb.lol)', description: 'Live ADS-B aircraft positions worldwide.',
    ttlSec: ctx.cfg.keys.openskyId ? 30 : 75, staleSec: 600, defaultLimit: 15000,
    async load() {
      try { return await viaOpenSky(); } catch (e) { ctx.log?.('warn', 'opensky failed, using adsb.lol', { error: e.message }); return viaAdsb(); }
    },
    project: defaultProject,
  };
}

export function military(ctx) {
  return {
    id: 'military', title: 'Military aircraft', source: 'adsb.lol', description: 'Aircraft flagged as military in the public ADS-B community feed.',
    ttlSec: 60, staleSec: 600, defaultLimit: 5000,
    async load() { return { items: normalizeAdsb(await ctx.http.json(`${ADSB}/mil`, { source: 'adsb.lol', maxBytes: 4 * 1048576 }), true), meta: {} }; },
    project: defaultProject,
  };
}
