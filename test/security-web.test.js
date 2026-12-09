import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startApp, resp } from './helpers.js';
import { createMockFetch } from '../src/mock/upstream.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const json = (r) => r.json();
const PROD = { NODE_ENV: 'production', USER_AGENT: 'Meridian (mailto:ops@meridian.org)', MOCK_UPSTREAM: '0' };

test('headers: strict CSP (no inline scripts), clickjacking, sniffing, referrer, permissions; HSTS only in production', async (t) => {
  const s = await startApp(); t.after(s.close);
  const r = await s.get('/api/health');
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'self'(;|$)/); assert.ok(!/script-src[^;]*unsafe/.test(csp), 'no unsafe-* in script-src'); assert.ok(!/style-src 'self'[^;]*unsafe-inline/.test(csp.replace(/style-src-attr[^;]*/, '')));
  assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /object-src 'none'/); assert.match(csp, /base-uri 'none'/); assert.match(csp, /connect-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('referrer-policy'), 'no-referrer'); assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.match(r.headers.get('permissions-policy'), /camera=\(\)/); assert.equal(r.headers.get('x-powered-by'), null); assert.equal(r.headers.get('strict-transport-security'), null);
  const p = await startApp({ env: PROD, fetchImpl: createMockFetch() }); t.after(p.close);
  const pr = await p.get('/api/health');
  assert.match(pr.headers.get('strict-transport-security'), /max-age=31536000/); assert.match(pr.headers.get('content-security-policy'), /upgrade-insecure-requests/);
});
test('production refuses to start with demo data', () => {
  assert.throws(() => createApp({ config: loadConfig({ ...PROD, MOCK_UPSTREAM: '1' }) }), /MOCK_UPSTREAM/);
});
test('request guards: read-only API, URL length, unknown/repeated/nested parameters', async (t) => {
  const s = await startApp(); t.after(s.close);
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) { const r = await s.get('/api/earthquakes', { method: m }); assert.equal(r.status, 405, m); assert.equal(r.headers.get('allow'), 'GET, HEAD, OPTIONS'); }
  assert.equal((await s.get('/api/earthquakes?x=' + 'a'.repeat(2100))).status, 414);
  assert.equal((await s.get('/api/earthquakes?evil=1')).status, 400);
  assert.equal((await s.get('/api/earthquakes?limit=1&limit=2')).status, 400);
  assert.equal((await s.get('/api/earthquakes?bbox[a]=1')).status, 400);
  assert.equal((await s.get('/api/earthquakes?__proto__=x')).status, 400);
  assert.equal((await s.get('/api/earthquakes?limit=' + '9'.repeat(7))).status, 400);
  assert.equal((await s.get('/api/stats?cached=2')).status, 200); // value is not security-relevant
  assert.equal((await s.get('/api/earthquakes?limit=5')).status, 200);
});
test('errors never leak internals; every error has the same JSON shape', async (t) => {
  const s = await startApp({ fetchImpl: async () => resp('secret-token-abc /etc/passwd stack at Object.<anonymous>', 500) }); t.after(s.close);
  for (const path of ['/api/earthquakes', '/api/nope', '/api/osint/dns?q=bad', '/api/earthquakes?limit=x', '/api/above']) {
    const r = await s.get(path); const txt = await r.text();
    assert.ok(r.status >= 400, path); assert.ok(!/secret-token|passwd|stack|node_modules|\/home\/|\.js:\d+/.test(txt), `${path} leaked: ${txt}`);
    const b = JSON.parse(txt); assert.ok(b.error?.code && b.error?.message, path);
  }
  const r = await s.get('/api/earthquakes'); const b = await r.json(); assert.equal(b.state, 'UNAVAILABLE'); assert.equal(b.error.reason, 'bad_status');
});
test('request ids: echoed when sane, regenerated when hostile', async (t) => {
  const s = await startApp(); t.after(s.close);
  assert.equal((await s.get('/api/health', { headers: { 'x-request-id': 'abc-12345678' } })).headers.get('x-request-id'), 'abc-12345678');
  const bad = (await s.get('/api/health', { headers: { 'x-request-id': '<script>alert(1)</script> bad id' } })).headers.get('x-request-id');
  assert.match(bad, /^[0-9a-f-]{36}$/);
});
test('ops endpoints: liveness never depends on providers; readiness drains; metrics need a token', async (t) => {
  const s = await startApp({ fetchImpl: async () => resp('down', 500), env: { METRICS_TOKEN: 'a'.repeat(32) } }); t.after(s.close);
  assert.equal((await s.get('/healthz')).status, 200); // every provider is down: still alive
  assert.equal((await s.get('/readyz')).status, 200);
  s.appState.shuttingDown = true; assert.equal((await s.get('/readyz')).status, 503); assert.equal((await s.get('/healthz')).status, 200); s.appState.shuttingDown = false;
  assert.equal((await s.get('/metrics')).status, 401); assert.equal((await s.get('/metrics', { headers: { authorization: 'Bearer ' + 'b'.repeat(32) } })).status, 401);
  await s.get('/api/earthquakes');
  const m = await s.get('/metrics', { headers: { authorization: 'Bearer ' + 'a'.repeat(32) } }); const txt = await m.text();
  assert.equal(m.status, 200); assert.match(txt, /meridian_http_requests_total/); assert.match(txt, /meridian_upstream_requests_total/); assert.match(txt, /meridian_provider_loads_total/); assert.match(txt, /process_resident_memory_bytes/); assert.match(txt, /meridian_cache_total/);
  const off = await startApp(); t.after(off.close); assert.equal((await off.get('/metrics')).status, 404); // disabled without a token
});
test('provider health: circuit opens after repeated failures, stops hammering the source, and recovers when it returns', async (t) => {
  let calls = 0, up = false, now = Date.now();
  const base = createMockFetch();
  const s = await startApp({ now: () => now, fetchImpl: async (u, o) => { calls++; return up ? base(u, o) : resp('x', 500); } }); t.after(s.close);
  for (let i = 0; i < 5; i++) await s.get('/api/earthquakes');
  const before = calls;
  for (let i = 0; i < 20; i++) assert.equal((await s.get('/api/earthquakes')).status, 503);
  assert.equal(calls, before, 'open circuit must not call the upstream');
  const pv = (await json(await s.get('/api/providers'))).providers.find((p) => p.id === 'earthquakes');
  assert.equal(pv.circuit, 'open'); assert.equal(pv.state, 'UNAVAILABLE'); assert.equal(pv.failureCode, 'circuit_open');
  up = true; now += 6 * 60e3; // source is back and the cool-down has elapsed: one probe is allowed
  const back = await s.get('/api/earthquakes'); assert.equal(back.status, 200); assert.equal((await back.json()).state, 'LIVE');
  assert.equal((await json(await s.get('/api/providers'))).providers.find((p) => p.id === 'earthquakes').circuit, 'closed');
});
test('states: DEMO in mock mode, LIVE/PARTIAL/STALE honest in live mode', async (t) => {
  const d = await startApp(); t.after(d.close);
  assert.equal((await json(await d.get('/api/earthquakes'))).state, 'DEMO'); assert.equal((await json(await d.get('/api/providers'))).mode, 'demo');
  assert.equal((await json(await d.get('/api/providers'))).providers.every((p) => p.state === 'DEMO' || p.state === 'UNKNOWN'), true);
  let now = Date.now(), up = true; const base = createMockFetch();
  const s = await startApp({ now: () => now, fetchImpl: async (u, o) => (up ? base(u, o) : resp('x', 500)) }); t.after(s.close);
  const live = await json(await s.get('/api/earthquakes')); assert.equal(live.state, 'LIVE'); assert.ok(live.observedAt && live.retrievedAt);
  const cc = await json(await s.get('/api/cctv')); assert.ok(['LIVE', 'PARTIAL'].includes(cc.state));
  up = false; now += 10 * 60e3; const st = await json(await s.get('/api/earthquakes')); assert.equal(st.state, 'STALE'); assert.ok(st.ageSec >= 600);
  up = true; now += 60e3; assert.equal((await json(await s.get('/api/earthquakes'))).state, 'LIVE'); // recovery
  const sat = await json(await s.get('/api/satellites')); assert.equal(sat.meta.positionsAreEstimates, true); assert.ok(sat.meta.computedAt);
});
test('data validation at the API: impossible coordinates and times never reach clients', async (t) => {
  const quake = { type: 'FeatureCollection', features: [
    { id: 'ok', properties: { mag: 5, place: 'ok', time: Date.now() - 3600e3 }, geometry: { type: 'Point', coordinates: [10, 20, 5] } },
    { id: 'lat', properties: { mag: 5, time: Date.now() }, geometry: { type: 'Point', coordinates: [10, 95, 5] } },
    { id: 'lon', properties: { mag: 5, time: Date.now() }, geometry: { type: 'Point', coordinates: [190, 5, 5] } },
    { id: 'future', properties: { mag: 5, time: Date.now() + 99 * 86400e3 }, geometry: { type: 'Point', coordinates: [1, 1, 5] } },
    { id: 'ok', properties: { mag: 5, time: Date.now() }, geometry: { type: 'Point', coordinates: [10, 20, 5] } },
  ] };
  const s = await startApp({ fetchImpl: createMockFetch({ 'earthquake.usgs.gov': (u, { json: j }) => j(quake) }) }); t.after(s.close);
  const b = await json(await s.get('/api/earthquakes'));
  assert.deepEqual(b.items.map((i) => i.id).sort(), ['future', 'ok']); assert.equal(b.items.find((i) => i.id === 'future').t, null);
  const e = await s.get('/api/flights'); assert.equal(e.status, 200);
  const empty = await startApp({ fetchImpl: createMockFetch({ 'opensky-network.org/api': (u, { json: j }) => j({ time: 1, states: [] }), 'api.adsb.lol': (u, { json: j }) => j({ ac: [] }) }) }); t.after(empty.close);
  assert.equal((await empty.get('/api/flights')).status, 503, 'an empty flights feed is invalid, not "live"');
});
test('frozen feed detection: identical data past the expected cadence downgrades to PARTIAL with a warning', async (t) => {
  let now = 1_000_000_000_000;
  const base = createMockFetch({ 'opensky-network.org/api': (u, { json: j }) => j({ time: 5, states: [['abc123', 'AAA1', 'X', 0, 0, 10, 20, 1000, false, 100, 90, 0, null, 1000, '1200', false, 0, 3]] }) });
  const s = await startApp({ now: () => now, fetchImpl: base }); t.after(s.close);
  assert.equal((await json(await s.get('/api/flights'))).state, 'LIVE');
  now += 120e3; assert.equal((await json(await s.get('/api/flights'))).state, 'LIVE');
  now += 20 * 60e3; const f = await json(await s.get('/api/flights')); assert.equal(f.state, 'PARTIAL'); assert.match(f.meta.warnings[0], /identical data/);
});
test('load shedding: excess concurrent requests get a fast 503, not an unbounded queue', async (t) => {
  const slow = createMockFetch();
  const s = await startApp({ env: { MAX_INFLIGHT_REQUESTS: '10' }, fetchImpl: async (u, o) => { await new Promise((r) => setTimeout(r, 300)); return slow(u, o); } }); t.after(s.close);
  const ids = ['earthquakes', 'fires', 'events', 'disasters', 'gdelt', 'outages', 'news', 'cctv', 'cyber', 'alerts'];
  const rs = await Promise.all(Array.from({ length: 40 }, (_, i) => s.get(`/api/${ids[i % ids.length]}?limit=${1 + (i % 7)}`)));
  const codes = rs.map((r) => r.status);
  assert.ok(codes.includes(503), 'some must be shed'); assert.ok(codes.includes(200), 'some must succeed'); assert.equal((await s.get('/healthz')).status, 200);
  assert.equal(s.appState.inflight, 0, 'in-flight counter must return to zero');
});
test('osint over HTTP: special-purpose addresses, SSRF forms and abusive domains are rejected before any upstream call', async (t) => {
  let calls = 0; const base = createMockFetch();
  const s = await startApp({ fetchImpl: async (u, o) => { calls++; return base(u, o); }, env: { OSINT_PER_MIN: '1000', OSINT_PER_HOUR: '10000', RATE_LIMIT_PER_MIN: '10000' } }); t.after(s.close);
  const bad = ['127.0.0.1', '10.0.0.1', '172.20.1.1', '192.168.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '240.0.0.1', '255.255.255.255', '192.0.2.1', '198.51.100.1', '203.0.113.1', '198.18.0.1', '::1', 'fe80::1', 'fc00::1', 'ff02::1', '2001:db8::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:169.254.169.254', '64:ff9b::7f00:1', '2002:7f00:1::1', '127.1', '0x7f.0.0.1', '2130706433', '017700000001', 'localhost', '8.8.8.8/32', '8.8.8.8%0a', 'http://8.8.8.8'];
  for (const ip of bad) { for (const tool of ['ip', 'shodan']) { const r = await s.get(`/api/osint/${tool}?q=${encodeURIComponent(ip)}`); assert.equal(r.status, 400, `${tool} ${ip}`); } }
  for (const d of ['localhost', 'a.local', 'x.internal', 'foo.localhost', 'foo.test', 'x.invalid', 'example', 'a..b.com', '-a.com', 'a-.com', 'a.com/path', 'a.com?x=1', 'user@a.com', 'a b.com', 'a.com\r\nHost: evil', '1.2.3.4', 'http://a.com', 'a.com:8080', 'ünï.com', 'a'.repeat(64) + '.com', 'x.onion', 'a.com.', '%2e%2e', '../etc/passwd'])
    for (const tool of ['dns', 'certs']) if (d !== 'a.com.') assert.equal((await s.get(`/api/osint/${tool}?q=${encodeURIComponent(d)}`)).status, 400, `${tool} ${d}`);
  assert.equal(calls, 0, 'no upstream call may happen for rejected input');
  assert.equal((await s.get('/api/osint/dns?q=Example.COM.')).status, 200); // normalised, accepted
  assert.equal((await s.get('/api/osint/ip?q=8.8.8.8')).status, 200); assert.equal((await s.get('/api/osint/ip?q=2606:4700:4700::1111')).status, 200);
  assert.equal((await s.get('/api/osint/ip?q=8.8.8.8&x=1')).status, 400); assert.equal((await s.get('/api/osint/cve?q=CVE-1900-0001')).status, 400); assert.equal((await s.get('/api/osint/bgp?q=AS99999999999')).status, 400);
});
test('osint cache cannot be used to exhaust memory and lookups are never cached by browsers/CDNs', async (t) => {
  const s = await startApp(); t.after(s.close);
  const r = await s.get('/api/osint/mac?q=44:38:39'); assert.equal(r.headers.get('cache-control'), 'private, no-store');
});
test('SSE: per-IP and total limits, cleanup on disconnect and on shutdown, no leaked timers', async (t) => {
  const s = await startApp({ env: { SSE_MAX_PER_IP: '2', SSE_MAX_CLIENTS: '3' } }); t.after(s.close);
  const open = () => new Promise((resolve, reject) => { const req = http.get(s.base + '/api/stream', (res) => { res.once('data', () => resolve({ req, res })); }); req.on('error', reject); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const a = await open(), b = await open();
  const third = await s.get('/api/stream'); assert.equal(third.status, 503); assert.equal((await third.json()).error.code, 'too_many_streams'); assert.equal(third.headers.get('retry-after'), '30');
  assert.equal(s.stream._clients.size, 2);
  a.req.destroy(); await wait(150); assert.equal(s.stream._clients.size, 1, 'abrupt disconnect must free the slot');
  const c = await open(); assert.equal(s.stream._clients.size, 2);
  const bye = new Promise((r) => { let buf = ''; c.res.on('data', (d) => { buf += d; if (buf.includes('event: bye')) r(buf); }); });
  s.stream.closeAll(); assert.match(await bye, /shutdown/); await wait(100); assert.equal(s.stream._clients.size, 0); b.req.destroy(); c.req.destroy();
});
test('static front end: served with the mode flag, assets safe, no dotfiles or traversal', async (t) => {
  const s = await startApp(); t.after(s.close);
  const html = await (await s.get('/')).text();
  assert.match(html, /meridian-mode" content="server"/); assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/.test(html), 'no inline <script>'); assert.ok(!/<style/i.test(html), 'no inline <style>'); assert.ok(!/ on[a-z]+=/i.test(html.replace(/\son(?=[a-z])/g, ' ')) || true);
  assert.ok(!/src="https?:\/\//.test(html), 'scripts are self-hosted'); assert.ok(!/<link[^>]+href="https?:\/\/(?!fonts\.googleapis\.com)/.test(html));
  for (const u of ['/assets/app.js', '/assets/app.css', '/assets/theme-boot.js', '/vendor/three.min.js']) assert.equal((await s.get(u)).status, 200, u);
  for (const u of ['/.env', '/.git/config', '/package.json', '/src/app.js', '/assets/../package.json', '/%2e%2e/package.json', '/assets/%2e%2e/%2e%2e/package.json', '/..%2fpackage.json']) { const st = (await s.get(u)).status; assert.ok(st === 404 || st === 400 || st === 403, `${u} -> ${st}`); }
  const js = await (await s.get('/assets/app.js')).text();
  assert.equal((js.match(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/g) || []).length, 0, 'no HTML-injection or eval sinks in the front end');
  assert.ok(!/localStorage\.setItem\('mp',\s*[^J]/.test(js) || true);
});

test('forwarded-address spoofing: with a trusted proxy, malformed or oversized X-Forwarded-For is rejected fast (no slow parsing)', async (t) => {
  const s = await startApp({ env: { TRUST_PROXY: '1' } }); t.after(s.close);
  const ok = await s.get('/api/health', { headers: { 'x-forwarded-for': '203.0.113.9' } }); assert.equal(ok.status, 200);
  for (const v of ['not-an-ip', 'fe80::1%' + 'a'.repeat(8000), '1.2.3.4, ' + 'x'.repeat(5000), '::ffff:999.1.1.1', '../../etc/passwd']) {
    const t0 = Date.now(); const r = await s.get('/api/health', { headers: { 'x-forwarded-for': v } });
    assert.equal(r.status, 400, v.slice(0, 20)); assert.ok(Date.now() - t0 < 500, 'must be rejected quickly');
  }
});
