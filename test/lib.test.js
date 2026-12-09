import test from 'node:test';
import assert from 'node:assert/strict';
import { TTLCache } from '../src/lib/cache.js';
import { createHttp, UpstreamError } from '../src/lib/http.js';
import { parseBBox, inBBox, haversineKm } from '../src/lib/geo.js';
import { parseCSV } from '../src/lib/csv.js';
import { sunTimes } from '../src/lib/sun.js';
import { loadConfig } from '../src/config.js';
import { resp } from './helpers.js';

test('cache: serves fresh hits without reloading', async () => {
  let t = 0, loads = 0;
  const c = new TTLCache({ now: () => t });
  const load = async () => ++loads;
  assert.equal((await c.get('k', { ttlMs: 100, load })).value, 1);
  t = 50;
  const hit = await c.get('k', { ttlMs: 100, load });
  assert.equal(hit.value, 1); assert.equal(hit.cached, true); assert.equal(loads, 1);
  t = 150;
  assert.equal((await c.get('k', { ttlMs: 100, load })).value, 2);
});
test('cache: simultaneous misses share one upstream call', async () => {
  let loads = 0;
  const c = new TTLCache();
  const load = async () => { loads++; await new Promise((r) => setTimeout(r, 20)); return 'x'; };
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => c.get('k', { ttlMs: 1000, load })));
  assert.equal(loads, 1); assert.ok(all.every((r) => r.value === 'x'));
});
test('cache: serves stale data when the loader fails, throws when there is nothing stale', async () => {
  let t = 0, fail = false;
  const c = new TTLCache({ now: () => t });
  const load = async () => { if (fail) throw new Error('boom'); return 'good'; };
  await assert.rejects(() => c.get('empty', { ttlMs: 10, load: async () => { throw new Error('nope'); } }), /nope/);
  await c.get('k', { ttlMs: 10, staleMs: 1000, load });
  t = 500; fail = true;
  const r = await c.get('k', { ttlMs: 10, staleMs: 1000, load });
  assert.equal(r.value, 'good'); assert.equal(r.stale, true);
  t = 5000;
  await assert.rejects(() => c.get('k', { ttlMs: 10, staleMs: 1000, load }), /boom/);
});

const cfg = { ...loadConfig({ NODE_ENV: 'test' }).http, retries: 1 };
const H = 'https://api.github.com/x'; // an allow-listed host
test('http: retries a 5xx once, then succeeds', async () => {
  let n = 0;
  const http = createHttp(cfg, async () => (++n === 1 ? resp('x', 503) : resp({ ok: true })));
  assert.deepEqual(await http.json(H, { source: 't' }), { ok: true }); assert.equal(n, 2);
});
test('http: does not retry a 404 and maps it to UpstreamError', async () => {
  let n = 0;
  const http = createHttp(cfg, async () => { n++; return resp('no', 404); });
  await assert.rejects(() => http.json(H, { source: 't' }), (e) => e instanceof UpstreamError && /404/.test(e.message) && e.code === 'bad_status');
  assert.equal(n, 1);
});
test('http: invalid JSON, network error and oversize bodies all become UpstreamError', async () => {
  await assert.rejects(() => createHttp(cfg, async () => resp('<html>', 200)).json(H), (e) => e.code === 'invalid_data');
  await assert.rejects(() => createHttp({ ...cfg, retries: 0 }, async () => { throw new TypeError('fetch failed'); }).json(H), (e) => e.code === 'network');
  await assert.rejects(() => createHttp({ ...cfg, maxBytes: 5 }, async () => resp('0123456789', 200, 'text/plain')).text(H), (e) => e.code === 'too_large');
});
test('geo: bbox parsing, antimeridian and distance', () => {
  assert.equal(parseBBox(''), null);
  assert.throws(() => parseBBox('1,2,3'), /bbox/);
  assert.throws(() => parseBBox('0,50,10,40'), /bbox/);
  assert.throws(() => parseBBox('a,b,c,d'), /bbox/);
  const b = parseBBox('170,-10,-170,10');
  assert.ok(inBBox(b, 0, 175) && inBBox(b, 0, -175) && !inBBox(b, 0, 0));
  assert.ok(Math.abs(haversineKm(51.5, -0.12, 48.85, 2.35) - 344) < 5);
});
test('csv: quotes and header mapping', () => {
  const rows = parseCSV('a,b\n1,"x,y"\n2,"q""t"\n');
  assert.deepEqual(rows, [{ a: '1', b: 'x,y' }, { a: '2', b: 'q"t' }]);
});
test('sun: plausible sunrise/sunset and polar day/night', () => {
  const s = sunTimes(new Date('2026-03-20T12:00:00Z'), 51.5, 0);
  const h = (iso) => new Date(iso).getUTCHours() + new Date(iso).getUTCMinutes() / 60;
  assert.ok(Math.abs(h(s.sunrise) - 6.0) < 0.6, s.sunrise); assert.ok(Math.abs(h(s.sunset) - 18.2) < 0.6, s.sunset);
  assert.equal(sunTimes(new Date('2026-06-21T12:00:00Z'), 80, 0).polar, 'day');
  assert.equal(sunTimes(new Date('2026-12-21T12:00:00Z'), 80, 0).polar, 'night');
});
test('config: invalid values fail start-up with a clear list (never silently "fixed")', () => {
  assert.throws(() => loadConfig({ PORT: 'abc', RATE_LIMIT_PER_MIN: '5', EARTHQUAKE_FEED: '../etc/passwd', SATELLITE_GROUPS: 'stations,bad group!' }), (e) => e.name === 'ConfigError' && e.problems.length === 4);
  const c = loadConfig({});
  assert.equal(c.port, 3000); assert.equal(c.rateLimitPerMin, 120); assert.equal(c.mock, false);
});
