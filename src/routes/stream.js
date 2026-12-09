import { Router } from 'express';

/**
 * GET /api/stream  Server-Sent Events: periodic counters + new earthquakes (reads the cache only; never triggers upstream calls).
 * Bounded everywhere: total clients, clients per IP, connection lifetime, per-client backpressure and the "seen" set.
 */
export function streamRoutes(svc, cfg, { metrics, limiter = (q, s, n) => n() }) {
  const r = Router();
  const clients = new Map(); // res -> { ip, timer, slow }
  const perIp = new Map();
  let seen = new Set(), primed = false, ticker = null, beat = null;
  const SEEN_MAX = 5000;

  function stopTimers() { if (!clients.size) { clearInterval(ticker); clearInterval(beat); ticker = beat = null; } }
  function drop(res) {
    const c = clients.get(res);
    if (!c) return;
    clearTimeout(c.timer);
    clients.delete(res);
    const n = (perIp.get(c.ip) || 1) - 1; n > 0 ? perIp.set(c.ip, n) : perIp.delete(c.ip);
    try { res.end(); } catch { /* already closed */ }
    metrics.gauge('meridian_sse_clients', {}, clients.size);
    stopTimers();
  }
  function broadcast(text) {
    for (const [res, c] of clients) {
      if (res.writableEnded || res.destroyed) { drop(res); continue; }
      if (!res.write(text)) { // backpressure: a client that cannot keep up is disconnected, never buffered without limit
        if (++c.slow > 3) { metrics.inc('meridian_sse_dropped_total', { reason: 'slow' }); drop(res); } else res.once('drain', () => { c.slow = 0; });
      }
    }
  }
  const send = (event, data) => broadcast(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  function tick() {
    const stats = {};
    for (const id of svc.registry.keys()) { const e = svc.peek(id); if (e) stats[id] = svc.countOf(id, e.value); }
    send('stats', { stats, t: new Date().toISOString() });
    const eq = svc.peek('earthquakes');
    if (eq) {
      const fresh = eq.value.items.filter((q) => !seen.has(q.id));
      if (primed) fresh.slice(0, 10).forEach((q) => send('quake', q));
      for (const q of eq.value.items) seen.add(q.id);
      if (seen.size > SEEN_MAX) seen = new Set(eq.value.items.map((q) => q.id)); // prune: keep only what is still in the feed
      primed = true;
    }
  }
  r.get('/stream', limiter, (req, res) => {
    const ip = req.ip || 'unknown';
    if (clients.size >= cfg.sse.maxClients || (perIp.get(ip) || 0) >= cfg.sse.maxPerIp) {
      metrics.inc('meridian_sse_rejected_total', {});
      return res.set('retry-after', '30').status(503).json({ error: { code: 'too_many_streams', message: 'Stream capacity reached, try again shortly.' } });
    }
    res.set({ 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 5000\n\n');
    res.write(`event: hello\ndata: ${JSON.stringify({ layers: [...svc.registry.keys()], maxAgeSec: cfg.sse.maxAgeSec })}\n\n`);
    const c = { ip, slow: 0, timer: setTimeout(() => { try { res.write('event: bye\ndata: {"reason":"max_age"}\n\n'); } catch { /* closed */ } drop(res); }, cfg.sse.maxAgeSec * 1000) };
    c.timer.unref?.();
    clients.set(res, c);
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    metrics.gauge('meridian_sse_clients', {}, clients.size);
    if (!ticker) { ticker = setInterval(tick, 15000); beat = setInterval(() => broadcast(': keepalive\n\n'), cfg.sse.heartbeatSec * 1000); ticker.unref?.(); beat.unref?.(); }
    req.on('close', () => drop(res));
    res.on('error', () => drop(res));
  });
  r._tick = tick;
  r._clients = clients;
  r.closeAll = () => { for (const res of [...clients.keys()]) { try { res.write('event: bye\ndata: {"reason":"shutdown"}\n\n'); } catch { /* closed */ } drop(res); } };
  return r;
}
