import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { wrap } from '../lib/errors.js';
import { strictQuery } from '../lib/validate.js';
import { providerState } from '../services/state.js';

const SAFE_CODES = new Set(['timeout', 'too_large', 'bad_status', 'bad_content', 'invalid_data', 'blocked', 'network', 'circuit_open', 'busy']);
export function metaRoutes(svc, ctx, version, appState) {
  const r = Router();
  const started = Date.now();
  // Minimal public health: nothing about infrastructure, upstream hosts or errors.
  r.get('/health', (req, res) => { res.set('cache-control', 'no-store'); res.json({ status: 'ok', version, mode: ctx.cfg.mock ? 'demo' : 'live', uptimeSec: Math.round((Date.now() - started) / 1000) }); });
  r.get('/layers', (req, res) => res.json({ layers: [...svc.registry.values()].map((p) => ({ id: p.id, title: p.title, source: p.source, description: p.description, geo: p.geo !== false, ttlSec: p.ttlSec, path: `/api/${p.id}` })) }));
  // Per-source freshness and state, with stable failure CODES only (never upstream messages).
  r.get('/providers', (req, res) => {
    const now = ctx.now();
    res.set('cache-control', 'public, max-age=10');
    res.json({ mode: ctx.cfg.mock ? 'demo' : 'live', providers: [...svc.registry.values()].map((p) => {
      const h = ctx.health[p.id] || {}, entry = svc.peek(p.id);
      return { id: p.id, title: p.title, source: p.source, license: p.license || null, limitations: p.limitations || null,
        state: providerState({ mock: ctx.cfg.mock, health: h, entry, expectedUpdateSec: p.expectedUpdateSec || p.ttlSec, now }),
        lastSuccess: h.lastSuccess || null, ageSec: h.lastSuccess ? Math.round((now - Date.parse(h.lastSuccess)) / 1000) : null, observedAt: h.observedAt || null,
        failureCode: SAFE_CODES.has(h.failureCode) ? h.failureCode : (h.failureCode ? 'error' : null), circuit: h.circuit || 'closed', count: h.lastCount ?? null, expectedUpdateSec: p.expectedUpdateSec || null };
    }) });
  });
  r.get('/stats', wrap(async (req, res) => {
    strictQuery(req.query, ['cached']);
    const stats = {}, status = {};
    await Promise.all([...svc.registry.keys()].map(async (id) => {
      try {
        if (req.query.cached === '1') { const e = svc.peek(id); if (!e) { status[id] = 'not_loaded'; return; } stats[id] = svc.countOf(id, e.value); status[id] = 'cached'; return; }
        const g = await svc.get(id); stats[id] = svc.countOf(id, g.value); status[id] = g.stale ? 'stale' : 'ok';
      } catch { status[id] = 'error'; }
    }));
    res.set('cache-control', 'public, max-age=15');
    res.json({ stats, status, timestamp: new Date().toISOString() });
  }));
  return r;
}
/** Root-level operational endpoints: liveness, readiness, metrics (token protected, disabled unless configured). */
export function opsRoutes(ctx, appState, metrics, svc) {
  const r = Router();
  r.get('/healthz', (req, res) => res.set('cache-control', 'no-store').json({ status: 'alive' })); // liveness: never touches providers
  r.get('/readyz', (req, res) => { res.set('cache-control', 'no-store'); return appState.shuttingDown ? res.status(503).json({ status: 'draining' }) : res.json({ status: 'ready' }); });
  r.get('/metrics', (req, res) => {
    const tok = ctx.cfg.metricsToken;
    if (!tok) return res.status(404).end();
    const got = Buffer.from(String(req.get('authorization') || '').replace(/^Bearer\s+/i, ''));
    const want = Buffer.from(tok);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return res.status(401).set('www-authenticate', 'Bearer').end();
    const m = process.memoryUsage();
    const extra = { process_resident_memory_bytes: m.rss, process_heap_used_bytes: m.heapUsed, meridian_inflight_requests: appState.inflight, meridian_cache_keys: svc.cache.stats().keys, meridian_cache_evictions_total: svc.cache.stats().evictions };
    for (const [id, h] of Object.entries(ctx.health)) { if (h.lastSuccess) extra[`meridian_provider_last_success_timestamp_seconds{provider="${id}"}`] = Math.round(Date.parse(h.lastSuccess) / 1000); extra[`meridian_provider_circuit_open{provider="${id}"}`] = h.circuit === 'open' ? 1 : 0; }
    res.set('content-type', 'text/plain; version=0.0.4').send(metrics.render(extra));
  });
  return r;
}
