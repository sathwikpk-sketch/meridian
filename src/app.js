import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { createHttp, UpstreamError } from './lib/http.js';
import { AppError } from './lib/errors.js';
import { log } from './lib/logger.js';
import { Metrics } from './lib/metrics.js';
import { TTLCache } from './lib/cache.js';
import { buildRegistry } from './providers/index.js';
import { createLayerService } from './services/layers.js';
import { metaRoutes, opsRoutes } from './routes/meta.js';
import { aboveRoutes } from './routes/above.js';
import { streamRoutes } from './routes/stream.js';
import { layerRoutes } from './routes/layers.js';
import { osintRoutes } from './routes/osint.js';
import { requestContext, loadShed, apiGuards, notFound, clientAddressGuard } from './middleware/common.js';
import { createLimiters } from './middleware/limits.js';
import { createMockFetch } from './mock/upstream.js';

export const VERSION = '1.1.0';

export function buildCsp(cfg) {
  const connect = ["'self'", ...(cfg.publicOrigin ? [cfg.publicOrigin] : [])];
  return {
    defaultSrc: ["'none'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", 'https://fonts.googleapis.com'],
    styleSrcAttr: ["'unsafe-inline'"], // inline style="" attributes only; <style> blocks and scripts are NOT allowed inline
    fontSrc: ['https://fonts.gstatic.com'],
    imgSrc: ["'self'", 'data:', 'blob:', 'https:'], // https: because camera snapshots come from many operators
    mediaSrc: ["'self'", 'blob:'],
    connectSrc: connect,
    manifestSrc: ["'self'"],
    frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"], objectSrc: ["'none'"],
    ...(cfg.production ? { upgradeInsecureRequests: [] } : {}),
  };
}

/** App factory: every dependency (config, fetch, clock) is injectable, so the whole API is testable offline. */
export function createApp({ config = loadConfig(), fetchImpl, now = Date.now } = {}) {
  const metrics = new Metrics();
  const appState = { inflight: 0, shuttingDown: false };
  const hooks = { observe: (host, outcome, sec) => { metrics.inc('meridian_upstream_requests_total', { host, outcome }); metrics.observe('meridian_upstream_seconds', { host }, sec); } };
  const http = createHttp(config.http, fetchImpl || (config.mock ? createMockFetch() : undefined), hooks);
  const ctx = { cfg: config, http, now, health: {}, log, metrics };
  const registry = buildRegistry(ctx);
  const cacheHooks = { hit: () => metrics.inc('meridian_cache_total', { result: 'hit' }), miss: () => metrics.inc('meridian_cache_total', { result: 'miss' }) };
  const svc = createLayerService({ registry, cache: new TTLCache({ now, maxEntries: 200, hooks: cacheHooks }) });
  const osintCache = new TTLCache({ now, maxEntries: 1000, hooks: cacheHooks });
  const limiters = createLimiters(config, metrics);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('query parser', 'simple'); // no nested objects / prototype tricks from query strings
  app.set('etag', 'strong');
  app.use(requestContext({ metrics, state: appState }));
  app.use(clientAddressGuard());
  app.use(loadShed({ state: appState, max: config.maxInflight, metrics }));
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: buildCsp(config) },
    crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: { policy: 'same-site' }, crossOriginOpenerPolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' }, frameguard: { action: 'deny' },
    strictTransportSecurity: config.production ? { maxAge: 31536000, includeSubDomains: true } : false,
  }));
  app.use((req, res, next) => { res.set('permissions-policy', 'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()'); next(); });
  app.use(compression({ filter: (req, res) => (req.path === '/api/stream' ? false : compression.filter(req, res)) }));

  app.use(opsRoutes(ctx, appState, metrics, svc));

  const api = express.Router();
  api.use(apiGuards());
  if (config.corsOrigins.length) api.use(cors({ origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins, methods: ['GET', 'HEAD'], maxAge: 600 })); // no credentials, ever
  api.use(limiters.api);
  api.use(metaRoutes(svc, ctx, VERSION, appState));
  api.use(aboveRoutes(svc, now, limiters.above));
  api.use(osintRoutes(svc, ctx, osintCache, limiters));
  const stream = streamRoutes(svc, config, { metrics, limiter: limiters.stream });
  api.use(stream);
  api.use(layerRoutes(svc, ctx));
  app.use('/api', api);
  app.use('/api', notFound());

  // Static front end. index.html is read once; the server tells the page whether it is expected to have a live API.
  const staticDir = config.staticDir ? path.resolve(config.staticDir) : fileURLToPath(new URL('../public', import.meta.url));
  const indexPath = path.join(staticDir, 'index.html');
  const indexHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8').replace('content="standalone"', 'content="server"') : null;
  app.use(limiters.static);
  if (indexHtml) app.get(['/', '/index.html'], (req, res) => res.set('content-type', 'text/html; charset=utf-8').set('cache-control', 'no-cache').send(indexHtml));
  app.use(express.static(staticDir, { maxAge: '5m', index: false, dotfiles: 'ignore', setHeaders: (res) => res.set('x-content-type-options', 'nosniff') }));

  app.use((err, req, res, next) => {
    res.set('cache-control', 'no-store');
    if (res.headersSent) return res.end();
    if (err instanceof AppError) return res.status(err.status).json({ error: { code: err.code, message: err.message, ...err.extra } });
    if (err instanceof UpstreamError) {
      log('warn', 'upstream failure', { requestId: req.id, source: err.source, code: err.code });
      return res.status(503).json({ state: 'UNAVAILABLE', error: { code: 'upstream_unavailable', source: err.source, reason: err.code, message: 'The data source is unavailable right now. Try again shortly.' } });
    }
    if (err?.type === 'entity.too.large' || err?.status === 413) return res.status(413).json({ error: { code: 'too_large', message: 'Request too large.' } });
    log('error', 'unhandled', { requestId: req.id, name: err?.name, message: err?.message });
    res.status(500).json({ error: { code: 'internal', message: 'Internal error', requestId: req.id } });
  });
  return { app, ctx, svc, stream, metrics, appState, close: () => { stream.closeAll(); http.close?.(); } };
}
