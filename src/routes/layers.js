import { Router } from 'express';
import { AppError, wrap } from '../lib/errors.js';
import { parseBBox } from '../lib/geo.js';
import { intParam, strictQuery } from '../lib/validate.js';
import { dataState } from '../services/state.js';

/** GET /api/:layer  (e.g. /api/earthquakes?bbox=-130,20,-60,55&limit=500) */
export function layerRoutes(svc, ctx) {
  const r = Router();
  r.get('/:layer', wrap(async (req, res) => {
    const p = svc.registry.get(req.params.layer);
    if (!p) throw new AppError(404, 'unknown_layer', 'Unknown layer. See /api/layers for the list.');
    strictQuery(req.query, p.geo === false ? ['limit', ...(p.id === 'markets' ? ['group'] : [])] : ['bbox', 'limit']);
    const bbox = p.geo === false ? null : parseBBox(req.query.bbox);
    const limit = intParam(req.query.limit, { name: 'limit', min: 1, max: 50000, def: p.defaultLimit || 1000 });
    let got;
    try { got = await svc.get(p.id); } catch (e) { e.state = 'UNAVAILABLE'; throw e; }
    const out = p.project(got.value, { bbox, limit, now: new Date(ctx.now()), query: req.query });
    const meta = { ...(got.value.meta || {}), ...(out.meta || {}) };
    res.set('cache-control', `public, max-age=${Math.min(p.ttlSec, 30)}`);
    res.json({
      layer: p.id, title: p.title, state: dataState({ mock: ctx.cfg.mock, stale: got.stale, meta }), source: p.source, license: p.license || null,
      retrievedAt: new Date(got.at).toISOString(), observedAt: meta.observedAt || null, ageSec: Math.round((ctx.now() - got.at) / 1000), stale: got.stale,
      count: out.items.length, total: out.total, truncated: out.total > out.items.length, items: out.items, meta, limitations: p.limitations || null,
    });
  }));
  return r;
}
