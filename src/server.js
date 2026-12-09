import { createApp } from './app.js';
import { loadConfig, ConfigError } from './config.js';
import { log } from './lib/logger.js';

let config;
try { config = loadConfig(); } catch (e) {
  if (e instanceof ConfigError) { console.error(`\n${e.message}\n\nSee .env.example. Refusing to start.\n`); process.exit(78); }
  throw e;
}
const built = createApp({ config });
const server = built.app.listen(config.port, config.host, () => {
  log('info', 'meridian-api listening', { host: config.host, port: config.port, env: config.nodeEnv, mode: config.mock ? 'demo' : 'live', opensky: !!config.keys.openskyId, firms: !!config.keys.firms });
});
server.requestTimeout = 30000; server.headersTimeout = 35000; server.keepAliveTimeout = 65000; server.maxConnections = config.maxConnections;

let closing = false;
function shutdown(signal, code = 0) {
  if (closing) return;
  closing = true;
  log('info', 'shutting down', { signal });
  built.appState.shuttingDown = true; // readiness goes 503 so the load balancer stops sending traffic
  built.stream.closeAll();
  server.close(() => { built.close(); log('info', 'drained'); process.exit(code); }); // stop accepting; wait for in-flight work
  server.closeIdleConnections?.();
  setTimeout(() => { log('warn', 'forcing shutdown after timeout'); server.closeAllConnections?.(); process.exit(code || 1); }, config.shutdownTimeoutMs).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (e) => log('error', 'unhandledRejection', { name: e?.name, message: e?.message }));
process.on('uncaughtException', (e) => { log('error', 'uncaughtException', { name: e?.name, message: e?.message }); shutdown('uncaughtException', 1); });
