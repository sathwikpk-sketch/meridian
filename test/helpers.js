import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
process.env.LOG_LEVEL = 'silent';

/** Starts the real app on an ephemeral port. */
export async function startApp({ env = {}, fetchImpl, now } = {}) {
  const config = loadConfig({ NODE_ENV: 'test', MOCK_UPSTREAM: fetchImpl ? '0' : '1', ...env });
  const built = createApp({ config, fetchImpl, now });
  const server = await new Promise((r) => { const s = built.app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { ...built, base, get: (p, init) => fetch(base + p, init), close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}
export const resp = (body, status = 200, type = 'application/json') => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });
