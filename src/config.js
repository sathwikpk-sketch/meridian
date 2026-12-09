export class ConfigError extends Error {
  constructor(problems) { super(`Invalid configuration:\n  - ${problems.join('\n  - ')}`); this.name = 'ConfigError'; this.problems = problems; }
}
const SAT_GROUPS = ['stations', 'visual', 'weather', 'noaa', 'gps-ops', 'galileo', 'beidou', 'glo-ops', 'science', 'geo', 'geodetic', 'resource', 'sarsat', 'amateur'];
const QUAKE_FEED = /^(all|1\.0|2\.5|4\.5|significant)_(hour|day|week|month)$/;

/** All configuration is parsed and VALIDATED here, once. Bad values fail start-up with a clear list instead of being silently "fixed". */
export function loadConfig(env = process.env) {
  const problems = [];
  const str = (k, d = '') => (env[k] === undefined || env[k] === '' ? d : String(env[k]).trim());
  const int = (k, d, min, max) => {
    const raw = str(k, '');
    if (raw === '') return d;
    if (!/^-?\d+$/.test(raw)) { problems.push(`${k} must be an integer (got "${raw.slice(0, 20)}")`); return d; }
    const n = Number(raw);
    if (n < min || n > max) { problems.push(`${k} must be between ${min} and ${max} (got ${n})`); return d; }
    return n;
  };
  const flag = (k) => { const v = str(k, '0'); if (!['0', '1'].includes(v)) problems.push(`${k} must be 0 or 1`); return v === '1'; };

  const nodeEnv = str('NODE_ENV', 'development');
  if (!['development', 'test', 'production'].includes(nodeEnv)) problems.push('NODE_ENV must be development, test or production');
  const production = nodeEnv === 'production';
  const rateLimitDisabled = flag('RATE_LIMIT_DISABLED');
  if (rateLimitDisabled && production) problems.push('RATE_LIMIT_DISABLED=1 is only for benchmarks and is not allowed in production');
  const mock = flag('MOCK_UPSTREAM');
  if (mock && production) problems.push('MOCK_UPSTREAM=1 is not allowed when NODE_ENV=production (demo data must never be served as real data)');

  const corsOrigins = str('CORS_ORIGINS', '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const o of corsOrigins) {
    if (o === '*') { if (production) problems.push('CORS_ORIGINS="*" is not allowed in production; list explicit origins'); continue; }
    if (!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(o)) problems.push(`CORS_ORIGINS entry "${o.slice(0, 60)}" is not a valid origin (expected scheme://host[:port], no path)`);
  }
  const publicOrigin = str('PUBLIC_ORIGIN', '');
  if (publicOrigin && !/^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(publicOrigin)) problems.push('PUBLIC_ORIGIN must be an https origin such as https://meridian.example.org');
  const userAgent = str('USER_AGENT', 'MeridianAPI/1.0 (+https://example.com/contact)');
  if (production && (/example\.com/i.test(userAgent) || !/(@|https?:\/\/)/.test(userAgent))) problems.push('USER_AGENT must contain a real contact e-mail or URL in production (several data providers require it)');
  const metricsToken = str('METRICS_TOKEN', '');
  if (metricsToken && metricsToken.length < 24) problems.push('METRICS_TOKEN must be at least 24 characters');
  const openskyId = str('OPENSKY_CLIENT_ID'), openskySecret = str('OPENSKY_CLIENT_SECRET');
  if (!!openskyId !== !!openskySecret) problems.push('OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET must be set together');
  const firms = str('FIRMS_API_KEY');
  if (firms && !/^[A-Za-z0-9]{16,64}$/.test(firms)) problems.push('FIRMS_API_KEY has an unexpected format');
  const quake = str('EARTHQUAKE_FEED', '2.5_day');
  if (!QUAKE_FEED.test(quake)) problems.push('EARTHQUAKE_FEED must be a USGS feed name such as 2.5_day or all_hour');
  const groups = str('SATELLITE_GROUPS', 'stations,visual,weather,gps-ops,science,geo').split(',').map((s) => s.trim()).filter(Boolean);
  for (const g of groups) if (!SAT_GROUPS.includes(g)) problems.push(`SATELLITE_GROUPS contains unknown group "${g.slice(0, 30)}" (allowed: ${SAT_GROUPS.join(', ')})`);

  const cfg = {
    nodeEnv, production, mock, rateLimitDisabled,
    port: int('PORT', 3000, 1, 65535),
    host: str('HOST', '0.0.0.0'),
    trustProxy: int('TRUST_PROXY', 0, 0, 10),
    corsOrigins, publicOrigin,
    rateLimitPerMin: int('RATE_LIMIT_PER_MIN', 120, 10, 10000),
    osintPerMin: int('OSINT_PER_MIN', 20, 1, 1000),
    osintPerHour: int('OSINT_PER_HOUR', 150, 1, 10000),
    maxInflight: int('MAX_INFLIGHT_REQUESTS', 200, 10, 5000),
    maxConnections: int('MAX_CONNECTIONS', 1000, 10, 20000),
    shutdownTimeoutMs: int('SHUTDOWN_TIMEOUT_MS', 10000, 1000, 60000),
    staticDir: str('STATIC_DIR', ''),
    metricsToken,
    sse: { maxClients: int('SSE_MAX_CLIENTS', 100, 1, 5000), maxPerIp: int('SSE_MAX_PER_IP', 3, 1, 5000), maxAgeSec: int('SSE_MAX_AGE_SEC', 1800, 30, 86400), heartbeatSec: int('SSE_HEARTBEAT_SEC', 20, 5, 120) },
    http: {
      timeoutMs: int('UPSTREAM_TIMEOUT_MS', 12000, 1000, 60000), retries: int('UPSTREAM_RETRIES', 1, 0, 3),
      maxBytes: int('UPSTREAM_MAX_MB', 80, 1, 200) * 1048576, maxConcurrent: int('UPSTREAM_MAX_CONCURRENT', 16, 1, 100), maxPerHost: int('UPSTREAM_MAX_PER_HOST', 4, 1, 20), maxHeavy: int('UPSTREAM_MAX_HEAVY', 2, 1, 6), userAgent,
    },
    keys: { openskyId, openskySecret, firms },
    earthquakeFeed: quake,
    satelliteGroups: groups,
  };
  if (problems.length) throw new ConfigError(problems);
  return Object.freeze({ ...cfg, sse: Object.freeze(cfg.sse), http: Object.freeze(cfg.http), keys: Object.freeze(cfg.keys) });
}
