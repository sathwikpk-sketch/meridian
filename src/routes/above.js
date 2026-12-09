import { Router } from 'express';
import { AppError, wrap } from '../lib/errors.js';
import { haversineKm } from '../lib/geo.js';
import { strictQuery } from '../lib/validate.js';
import { sunTimes } from '../lib/sun.js';
import { passes } from '../providers/satellites.js';

const ISS = 25544;
/** GET /api/above?lat=..&lon=..  What is overhead / nearby right now. Each part degrades independently. */
export function aboveRoutes(svc, now = Date.now, limiter = (q, s, n) => n()) {
  const r = Router();
  r.get('/above', limiter, wrap(async (req, res) => {
    strictQuery(req.query, ['lat', 'lon']);
    const NUM = /^-?\d{1,3}(\.\d{1,6})?$/;
    const lat = NUM.test(req.query.lat ?? '') ? Number(req.query.lat) : NaN, lon = NUM.test(req.query.lon ?? '') ? Number(req.query.lon) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw new AppError(400, 'bad_coordinates', 'lat (-90..90) and lon (-180..180) are required numbers');
    const at = new Date(now());
    const [sats, fl, eq, fi] = await Promise.allSettled(['satellites', 'flights', 'earthquakes', 'fires'].map((id) => svc.get(id)));
    const warnings = [];
    const out = { location: { lat, lon }, at: at.toISOString(), sun: sunTimes(at, lat, lon), iss: null, aircraft: null, earthquakes: null, fires: null, warnings };

    if (sats.status === 'fulfilled') {
      const iss = sats.value.value.elements.find((e) => e.id === ISS);
      out.iss = iss ? { passes: passes(iss, lat, lon, at) } : null;
      if (!iss) warnings.push('ISS orbital elements not available');
    } else warnings.push('satellites unavailable');

    if (fl.status === 'fulfilled') {
      const near = fl.value.value.items.filter((a) => !a.gnd && haversineKm(lat, lon, a.lat, a.lon) <= 100);
      out.aircraft = { within100km: near.length, closest: near.map((a) => ({ cs: a.cs, id: a.id, altM: a.alt, distKm: Math.round(haversineKm(lat, lon, a.lat, a.lon)) })).sort((a, b) => a.distKm - b.distKm).slice(0, 5) };
    } else warnings.push('aircraft unavailable');

    if (eq.status === 'fulfilled') {
      const cutoff = at.getTime() - 24 * 3600e3;
      const near = eq.value.value.items.filter((q) => q.t && Date.parse(q.t) >= cutoff && haversineKm(lat, lon, q.lat, q.lon) <= 500);
      out.earthquakes = { within500km24h: near.length, strongest: near.reduce((m, q) => (q.mag > (m?.mag ?? -1) ? q : m), null) };
    } else warnings.push('earthquakes unavailable');

    if (fi.status === 'fulfilled') out.fires = { within100km: fi.value.value.items.filter((f) => haversineKm(lat, lon, f.lat, f.lon) <= 100).length };
    else warnings.push('fires unavailable');

    res.set('cache-control', 'no-store');
    res.json(out);
  }));
  return r;
}
