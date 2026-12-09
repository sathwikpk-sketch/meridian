// Starts the REAL server process in production mode and checks start-up validation, endpoints and graceful shutdown.
import { spawn } from 'node:child_process';
import http from 'node:http';

const PORT = 3300 + Math.floor(Math.random() * 400);
const env = { ...process.env, NODE_ENV: 'production', PORT: String(PORT), HOST: '127.0.0.1', USER_AGENT: 'Meridian-smoke (mailto:ops@meridian.invalid)', UPSTREAM_TIMEOUT_MS: '2000', UPSTREAM_RETRIES: '0', LOG_LEVEL: 'silent', SHUTDOWN_TIMEOUT_MS: '5000' };
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const run = (e) => new Promise((resolve) => { const c = spawn('node', ['src/server.js'], { env: e, stdio: ['ignore', 'pipe', 'pipe'] }); let err = ''; c.stderr.on('data', (d) => { err += d; }); c.on('exit', (code) => resolve({ code, err })); });
const get = (p) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, body: b })); }).on('error', reject));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. production refuses demo data and placeholder configuration
const bad = await run({ ...env, MOCK_UPSTREAM: '1' });
check('refuses to start with MOCK_UPSTREAM=1 in production', bad.code === 78 && /MOCK_UPSTREAM/.test(bad.err), `exit ${bad.code}`);
const bad2 = await run({ ...env, USER_AGENT: '' });
check('refuses to start without a real contact in USER_AGENT', bad2.code === 78 && /USER_AGENT/.test(bad2.err), `exit ${bad2.code}`);
const bad3 = await run({ ...env, PORT: 'abc' });
check('refuses to start with a malformed PORT (no silent default)', bad3.code === 78, `exit ${bad3.code}`);

// 2. real start-up
const child = spawn('node', ['src/server.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let exited = null; child.on('exit', (code, sig) => { exited = { code, sig, at: Date.now() }; });
let up = false;
for (let i = 0; i < 40 && !up; i++) { await sleep(150); try { up = (await get('/healthz')).status === 200; } catch { /* not yet */ } }
check('process starts and answers /healthz', up);
const ready = await get('/readyz'); check('/readyz is 200 while serving', ready.status === 200);
const h = await get('/api/health'); const hb = JSON.parse(h.body);
check('public health is minimal and reports live mode', hb.status === 'ok' && hb.mode === 'live' && !('sources' in hb) && !('cache' in hb), h.body.slice(0, 80));
check('HSTS and CSP present in production', /max-age=31536000/.test(h.headers['strict-transport-security'] || '') && /upgrade-insecure-requests/.test(h.headers['content-security-policy'] || ''));
const layer = await get('/api/earthquakes');
const lb = JSON.parse(layer.body);
check('layer answers LIVE (200) or fails CLEANLY as UNAVAILABLE (503, no internals)', ((layer.status === 200 && (lb.state === 'LIVE' || lb.state === 'PARTIAL')) || (layer.status === 503 && lb.state === 'UNAVAILABLE')) && !/\bat .+\(.+:\d+:\d+\)|node_modules|\/home\//.test(layer.body), `${layer.status} ${lb.state || lb.error?.reason}`);
const m = await get('/metrics'); check('/metrics is disabled without a token', m.status === 404);
const idx = await get('/'); check('front end is served and stamped as server-mode', idx.status === 200 && /content="server"/.test(idx.body));

// 3. graceful shutdown with an open SSE stream
const sse = await new Promise((resolve) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: '/api/stream' }, (res) => { let buf = ''; res.on('data', (d) => { buf += d; }); res.on('close', () => resolve(buf)); }); r.on('error', () => resolve('error')); setTimeout(() => { const t0 = Date.now(); child.kill('SIGTERM'); global.__t0 = t0; }, 400); });
await sleep(300);
check('SIGTERM: open stream receives a goodbye event', /event: bye/.test(sse) && /shutdown/.test(sse));
check('SIGTERM: process drains and exits 0 quickly', exited && exited.code === 0 && exited.at - global.__t0 < 3000, exited ? `exit ${exited.code} in ${exited.at - global.__t0} ms` : 'did not exit');
const ok = results.every(Boolean);
console.log(ok ? `\nall ${results.length} production smoke checks passed` : '\nPRODUCTION SMOKE FAILED');
process.exit(ok ? 0 : 1);
