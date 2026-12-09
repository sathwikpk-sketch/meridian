import { createHash } from 'node:crypto';
import { flights, military } from './flights.js';
import { satellites } from './satellites.js';
import { earthquakes } from './earthquakes.js';
import { fires } from './fires.js';
import { events } from './events.js';
import { spaceWeather } from './spaceWeather.js';
import { alerts } from './alerts.js';
import { cctv } from './cctv.js';
import { cyber } from './cyber.js';
import { disasters } from './disasters.js';
import { gdelt } from './gdelt.js';
import { markets } from './markets.js';
import { outages } from './outages.js';
import { news } from './news.js';
import { buoys } from './buoys.js';
import { PROVIDER_META } from './meta.js';
import { Breaker } from '../lib/breaker.js';
import { UpstreamError } from '../lib/http.js';
import { cleanItems, sane } from '../lib/validate.js';

const OBS_KEYS = ['t', 'published', 'added', 'from', 'date'];
const newest = (items, now) => { let best = null; for (const it of items) for (const k of OBS_KEYS) { const v = it[k]; if (typeof v === 'string' && v.length > 7) { const iso = sane(v, now); if (iso && (!best || iso > best)) best = iso; } } return best; };

/** Builds every layer and wraps load() with: circuit breaker, validation gate, empty/unchanged detection and health bookkeeping. */
export function buildRegistry(ctx) {
  const map = new Map();
  for (const make of [flights, military, satellites, earthquakes, fires, events, spaceWeather, alerts, cctv, cyber, disasters, gdelt, markets, outages, news, buoys]) {
    const base = make(ctx);
    const p = Object.assign(base, PROVIDER_META[base.id] || {});
    const raw = p.load.bind(p);
    const breaker = new Breaker({ now: ctx.now });
    const h = ctx.health[p.id] = { state: 'UNKNOWN', lastSuccess: null, lastFailure: null, failureCode: null, consecutiveFailures: 0, successes: 0, failures: 0, circuit: 'closed', lastDurationMs: null, lastCount: null, observedAt: null, unchangedSince: null };
    let lastPrint = null, lastChange = ctx.now();
    p.breaker = breaker;
    p.load = async () => {
      const t0 = ctx.now();
      const record = (ok, code) => {
        h.circuit = breaker.state; h.lastDurationMs = ctx.now() - t0;
        if (ok) { h.lastSuccess = new Date(ctx.now()).toISOString(); h.consecutiveFailures = 0; h.failureCode = null; h.successes++; } else { h.lastFailure = new Date(ctx.now()).toISOString(); h.consecutiveFailures++; h.failureCode = code; h.failures++; }
        ctx.metrics?.inc('meridian_provider_loads_total', { provider: p.id, outcome: ok ? 'ok' : code });
        ctx.metrics?.observe('meridian_provider_load_seconds', { provider: p.id }, (ctx.now() - t0) / 1000);
      };
      if (!breaker.allow()) { record(false, 'circuit_open'); throw new UpstreamError('circuit open', { source: p.id, code: 'circuit_open', status: 503 }); }
      try {
        const data = await raw();
        data.meta = { ...(data.meta || {}) };
        if (p.id !== 'satellites') {
          if (p.geo !== false) { const c = cleanItems(data.items, { geo: true, now: ctx.now() }); data.items = c.items; if (c.invalid || c.duplicate) data.meta.dropped = { invalid: c.invalid, duplicate: c.duplicate }; }
          if (!data.items.length && !p.allowEmpty) throw new UpstreamError('provider returned no records', { source: p.id, code: 'invalid_data' });
          data.meta.observedAt = data.meta.observedAt || newest(data.items, ctx.now());
          h.lastCount = data.items.length;
        } else h.lastCount = data.elements.length;
        const print = createHash('sha1').update(JSON.stringify(data.items?.slice(0, 100) ?? data.meta.groups)).update(String(data.items?.length)).digest('hex');
        if (print !== lastPrint) { lastPrint = print; lastChange = ctx.now(); h.unchangedSince = null; }
        else if (p.expectChangeMin && ctx.now() - lastChange > p.expectChangeMin * 60000) { h.unchangedSince = new Date(lastChange).toISOString(); data.meta.warnings = [...(data.meta.warnings || []), `identical data for more than ${p.expectChangeMin} minutes; the source may be frozen`]; data.meta.partial = true; }
        h.observedAt = data.meta.observedAt || null;
        breaker.success(); record(true);
        return data;
      } catch (e) { breaker.failure(); record(false, e.code || 'invalid_data'); throw e; }
    };
    map.set(p.id, p);
  }
  return map;
}
