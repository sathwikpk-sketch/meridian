import { randomUUID } from 'node:crypto';
import net from 'node:net';
import { AppError } from '../lib/errors.js';
import { log } from '../lib/logger.js';

/** Request id (accepts a sane incoming one), access log without query strings, metrics, and in-flight accounting. */
export function requestContext({ metrics, state }) {
  return (req, res, next) => {
    const inc = req.get('x-request-id');
    req.id = inc && /^[A-Za-z0-9._-]{8,64}$/.test(inc) ? inc : randomUUID();
    res.set('x-request-id', req.id);
    const t0 = process.hrtime.bigint();
    state.inflight++;
    let done = false;
    const finish = () => {
      if (done) return; done = true; state.inflight--;
      const sec = Number(process.hrtime.bigint() - t0) / 1e9;
      const route = req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : (req.path.startsWith('/api') ? '/api/*' : '/static');
      metrics.inc('meridian_http_requests_total', { route, method: req.method, status: res.statusCode });
      metrics.observe('meridian_http_request_seconds', { route }, sec);
      if (!(req.path === '/healthz' || req.path === '/readyz')) log(res.statusCode >= 500 ? 'error' : 'info', 'request', { requestId: req.id, method: req.method, route, status: res.statusCode, durationMs: Math.round(sec * 1000) });
    };
    res.on('finish', finish); res.on('close', finish);
    next();
  };
}
/** The client address comes from the socket, or from X-Forwarded-For when a trusted proxy is configured. Reject anything that is not a well-formed IP before it reaches rate limiting. */
export function clientAddressGuard() {
  return (req, res, next) => {
    const ip = String(req.ip || '');
    if (ip.length <= 64 && net.isIP(ip.replace(/^::ffff:/i, '')) !== 0) return next();
    res.status(400).json({ error: { code: 'bad_client_address', message: 'Client address could not be determined.' } });
  };
}
/** Sheds load instead of queueing without bound. */
export function loadShed({ state, max, metrics }) {
  return (req, res, next) => {
    if (req.path === '/healthz' || req.path === '/readyz' || state.inflight <= max) return next();
    metrics.inc('meridian_load_shed_total', {});
    res.set('retry-after', '2').status(503).json({ error: { code: 'busy', message: 'The service is at capacity. Retry in a moment.' } });
  };
}
export function apiGuards() {
  return (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return res.set('allow', 'GET, HEAD, OPTIONS').status(405).json({ error: { code: 'method_not_allowed', message: 'This API is read-only.' } });
    if (req.originalUrl.length > 2048) return res.status(414).json({ error: { code: 'uri_too_long', message: 'Request URL is too long.' } });
    next();
  };
}
export const notFound = () => (req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Unknown API route. See /api/layers.' } });
export { AppError };
