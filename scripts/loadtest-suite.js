// Measured load/soak/recovery suite. Starts the REAL server as a child process (demo mode so no internet is needed) and drives it.
// Usage: node scripts/loadtest-suite.js [quick|full]
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import { writeFileSync } from 'node:fs';
import os from 'node:os';

const full = process.argv[2] === 'full';
const SECS = full ? 15 : 6;
const PORT = 4100 + Math.floor(Math.random() * 500), TOKEN = 'm'.repeat(32);
const env = { ...process.env, NODE_ENV: 'development', MOCK_UPSTREAM: '1', RATE_LIMIT_DISABLED: '1', PORT: String(PORT), HOST: '127.0.0.1', LOG_LEVEL: 'silent', METRICS_TOKEN: TOKEN, SSE_MAX_CLIENTS: '2000', SSE_MAX_PER_IP: '2000', MAX_INFLIGHT_REQUESTS: '5000', OSINT_PER_MIN: '1000', OSINT_PER_HOUR: '10000' };
const srv = spawn('node', ['src/server.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (path, headers = {}) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: PORT, path, headers }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b })); }).on('error', rej));
const rss = async () => { const m = (await get('/metrics', { authorization: `Bearer ${TOKEN}` })).body.match(/process_resident_memory_bytes (\d+)/); return m ? Math.round(Number(m[1]) / 1048576) : null; };
const load = (path, conns) => JSON.parse(execFileSync('node', ['scripts/loadtest.js', `http://127.0.0.1:${PORT}`, path, String(conns), String(SECS)], { encoding: 'utf8' }));
for (let i = 0; i < 50; i++) { try { if ((await get('/healthz')).status === 200) break; } catch { await sleep(100); } }
const out = { when: new Date().toISOString(), node: process.version, cpu: `${os.cpus().length} x ${os.cpus()[0]?.model}`, totalMemGB: +(os.totalmem() / 2 ** 30).toFixed(1), seconds: SECS, results: {} };
for (const p of ['/api/earthquakes?limit=100', '/api/flights?limit=500', '/api/satellites?limit=200', '/api/health', '/']) await get(p); // warm the cache
out.baselineRssMB = await rss();
for (const [name, path, conns] of [['health', '/healthz', 50], ['earthquakes_cached', '/api/earthquakes?limit=100', 50], ['flights_cached_500', '/api/flights?limit=500', 50], ['satellites_computed_per_request', '/api/satellites?limit=200', 20], ['static_index', '/', 50], ['earthquakes_200_conns', '/api/earthquakes?limit=100', 200]]) {
  out.results[name] = load(path, conns); console.log(name, JSON.stringify({ rps: out.results[name].rps, p50: out.results[name].p50ms, p99: out.results[name].p99ms, errors: out.results[name].errors, codes: out.results[name].statusCodes }));
}
out.rssAfterHttpLoadMB = await rss();

// SSE: open many, hold, close; memory must return near baseline and the client table must empty
const open = [];
const before = await rss();
await Promise.all(Array.from({ length: 500 }, () => new Promise((resolve) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: '/api/stream' }, (res) => { res.once('data', () => resolve()); res.on('error', () => {}); }); r.on('error', () => resolve()); open.push(r); })));
await sleep(500);
out.sse = { opened: 500, rssWith500ClientsMB: await rss(), rssBeforeMB: before };
open.forEach((r) => r.destroy()); await sleep(1500);
out.sse.rssAfterCloseMB = await rss();
let churnOk = 0;
for (let i = 0; i < 300; i++) await new Promise((resolve) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: '/api/stream' }, (res) => { res.once('data', () => { churnOk++; r.destroy(); resolve(); }); }); r.on('error', () => resolve()); });
await sleep(1500);
out.sse.churnConnectDisconnect = churnOk; out.sse.rssAfterChurnMB = await rss();
console.log('sse', JSON.stringify(out.sse));

// Memory growth under attacker-controlled cache keys: thousands of distinct OSINT queries
const r0 = await rss();
for (let i = 0; i < 3000; i++) await get(`/api/osint/mac?q=${(0x100000 + i).toString(16).match(/../g).join(':')}`);
out.osintUniqueKeys = { requests: 3000, rssBeforeMB: r0, rssAfterMB: await rss(), cacheBound: 'maxEntries=1000 (LRU)' };
console.log('osint-unique', JSON.stringify(out.osintUniqueKeys));
const metrics = (await get('/metrics', { authorization: `Bearer ${TOKEN}` })).body;
out.cacheKeysAtEnd = Number((metrics.match(/meridian_cache_keys (\d+)/) || [])[1]); out.inflightAtEnd = Number((metrics.match(/meridian_inflight_requests (\d+)/) || [])[1]);
srv.kill('SIGTERM'); await sleep(300);
writeFileSync(`docs/loadtest-${full ? 'full' : 'quick'}.json`, JSON.stringify(out, null, 2));
console.log('done', JSON.stringify({ baselineRssMB: out.baselineRssMB, afterLoad: out.rssAfterHttpLoadMB, cacheKeysAtEnd: out.cacheKeysAtEnd, inflightAtEnd: out.inflightAtEnd }));
process.exit(0);
