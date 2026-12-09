import rateLimit from 'express-rate-limit';

/**
 * Tiered, per-client limits. NOTE: the default store is in process memory, so limits are per instance.
 * Running more than one instance requires a shared store (e.g. Redis) - see docs/OPERATIONS.md.
 */
export function createLimiters(cfg, metrics) {
  const make = (name, limit, windowMs = 60000, message = 'Too many requests. Slow down a little.') => rateLimit({
    windowMs, limit, skip: () => cfg.rateLimitDisabled, standardHeaders: 'draft-7', legacyHeaders: false, validate: { trustProxy: false, xForwardedForHeader: false },
    handler: (req, res) => { metrics.inc('meridian_rate_limited_total', { limiter: name }); res.status(429).json({ error: { code: 'rate_limited', message } }); },
  });
  const base = cfg.rateLimitPerMin;
  return {
    api: make('api', base),
    above: make('above', Math.max(10, Math.floor(base / 4)), 60000, 'Too many location lookups. Wait a minute.'),
    stream: make('stream', 6, 60000, 'Too many stream connections.'),
    osintBurst: make('osint_burst', cfg.osintPerMin, 60000, 'Lookup limit reached. Wait a minute.'),
    osintHourly: make('osint_hourly', cfg.osintPerHour, 3600000, 'Hourly lookup quota reached.'),
    static: make('static', base * 3),
  };
}
