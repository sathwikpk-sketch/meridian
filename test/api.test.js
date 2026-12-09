import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startApp, resp } from './helpers.js';
import { createMockFetch } from '../src/mock/upstream.js';

const json = (r) => r.json();

test('health, layer catalogue and unknown routes', async (t) => {
  const s = await startApp(); t.after(s.close);
  const h = await json(await s.get('/api/health'));
  assert.equal(h.status, 'ok'); assert.equal(h.mode, 'demo'); assert.ok(!('sources' in h) && !('cache' in h), 'health must not expose internals');
  const l = await json(await s.get('/api/layers'));
  assert.equal(l.layers.length, 16); assert.ok(l.layers.some((x) => x.id === 'flights'));
  const r = await s.get('/api/nope'); assert.equal(r.status, 404); assert.equal((await r.json()).error.code, 'unknown_layer');
  const r2 = await s.get('/api/a/b/c'); assert.equal(r2.status, 404); assert.equal((await r2.json()).error.code, 'not_found');
});
test('layers: bbox, limit, validation and envelope', async (t) => {
  const s = await startApp(); t.after(s.close);
  const all = await json(await s.get('/api/earthquakes'));
  assert.equal(all.count, 4); assert.equal(all.layer, 'earthquakes'); assert.equal(all.stale, false); assert.ok(all.retrievedAt); assert.equal(all.state, 'DEMO'); assert.ok(all.limitations && all.license);
  const asia = await json(await s.get('/api/earthquakes?bbox=100,0,180,40'));
  assert.deepEqual(asia.items.map((x) => x.id), ['us1']);
  const lim = await json(await s.get('/api/flights?limit=10'));
  assert.equal(lim.count, 10); assert.equal(lim.truncated, true); assert.equal(lim.total, 480);
  assert.equal((await s.get('/api/earthquakes?bbox=bad')).status, 400);
  assert.equal((await s.get('/api/earthquakes?limit=0')).status, 400);
  assert.equal((await s.get('/api/earthquakes?limit=abc')).status, 400);
});
test('every layer answers in mock mode', async (t) => {
  const s = await startApp(); t.after(s.close);
  for (const id of ['flights', 'military', 'satellites', 'earthquakes', 'fires', 'events', 'spaceWeather', 'alerts', 'cctv', 'cyber', 'disasters', 'gdelt', 'markets', 'outages', 'news']) {
    const r = await s.get(`/api/${id}`);
    assert.equal(r.status, 200, id);
    const b = await r.json();
    assert.ok(b.count > 0, `${id} returned nothing`);
  }
  const sats = await json(await s.get('/api/satellites'));
  assert.ok(sats.items.some((x) => x.id === 25544) && sats.items.every((x) => Math.abs(x.lat) <= 90));
  const sw = await json(await s.get('/api/spaceWeather'));
  assert.equal(sw.items[0].kp, 5);
  const cy = await json(await s.get('/api/cyber'));
  assert.equal(cy.meta.botnets.activeC2, 2); assert.equal(cy.meta.exploited.total, 2);
  const cc = await json(await s.get('/api/cctv'));
  assert.ok(['tfl', 'caltrans', 'ontario', 'alberta', 'singapore', 'ottawa'].every((k) => typeof cc.meta.sources[k] === 'number'), JSON.stringify(cc.meta.sources));
});
test('above: sun, ISS passes, nearby counts; bad input is a 400', async (t) => {
  const s = await startApp({ now: () => Date.parse('2026-10-07T12:00:00Z') }); t.after(s.close);
  const b = await json(await s.get('/api/above?lat=40&lon=-100'));
  assert.ok(b.sun.sunrise && b.sun.sunset); assert.ok(Array.isArray(b.iss.passes)); assert.equal(typeof b.aircraft.within100km, 'number'); assert.deepEqual(b.warnings, []);
  for (const q of ['', '?lat=1', '?lat=a&lon=1', '?lat=91&lon=0', '?lat=0&lon=181']) assert.equal((await s.get(`/api/above${q}`)).status, 400, q);
});
test('upstream failure becomes a clean 503 with no internals leaked', async (t) => {
  const s = await startApp({ fetchImpl: async () => resp('boom', 500) }); t.after(s.close);
  const r = await s.get('/api/earthquakes');
  assert.equal(r.status, 503);
  const body = await r.json();
  assert.equal(body.error.code, 'upstream_unavailable'); assert.ok(!JSON.stringify(body).includes('boom') && !JSON.stringify(body).includes('stack'));
  const pv = await json(await s.get('/api/providers'));
  const eq = pv.providers.find((p) => p.id === 'earthquakes');
  assert.equal(eq.state, 'UNAVAILABLE'); assert.equal(eq.failureCode, 'bad_status'); assert.ok(!JSON.stringify(pv).includes('boom'));
});
test('stale-on-error: last good data keeps flowing and is flagged', async (t) => {
  let now = 1_000_000, up = true;
  const base = createMockFetch();
  const s = await startApp({ now: () => now, fetchImpl: async (u, o) => (up ? base(u, o) : resp('down', 502)) }); t.after(s.close);
  assert.equal((await json(await s.get('/api/earthquakes'))).stale, false);
  up = false; now += 10 * 60e3;
  const r = await s.get('/api/earthquakes');
  assert.equal(r.status, 200);
  const b = await r.json(); assert.equal(b.stale, true); assert.equal(b.state, 'STALE'); assert.equal(b.count, 4);
});
test('flights fall back to adsb.lol when OpenSky is down', async (t) => {
  const base = createMockFetch({ 'opensky-network.org/api': () => resp('down', 500) });
  const s = await startApp({ fetchImpl: base }); t.after(s.close);
  const b = await json(await s.get('/api/flights'));
  assert.equal(b.meta.source, 'adsb.lol'); assert.ok(b.count >= 2); assert.equal(b.state, 'PARTIAL'); assert.match(b.meta.coverage, /regional/);
});
test('opensky credentials: token requested once and sent as Bearer', async (t) => {
  const calls = [];
  const base = createMockFetch();
  const s = await startApp({ env: { OPENSKY_CLIENT_ID: 'id', OPENSKY_CLIENT_SECRET: 'secret' }, fetchImpl: async (u, o) => { calls.push({ u: String(u), auth: o?.headers?.authorization, method: o?.method }); return base(u, o); } });
  t.after(s.close);
  const b = await json(await s.get('/api/flights'));
  assert.equal(b.meta.authenticated, true);
  assert.ok(calls.some((c) => c.u.includes('auth.opensky') && c.method === 'POST'));
  assert.equal(calls.find((c) => c.u.includes('states/all')).auth, 'Bearer demo-token');
});
test('stats: ?cached=1 never calls upstream', async (t) => {
  let hits = 0;
  const base = createMockFetch();
  const s = await startApp({ fetchImpl: async (u, o) => { hits++; return base(u, o); } }); t.after(s.close);
  const cold = await json(await s.get('/api/stats?cached=1'));
  assert.equal(hits, 0); assert.equal(cold.status.flights, 'not_loaded');
  await s.get('/api/earthquakes');
  const warm = await json(await s.get('/api/stats?cached=1'));
  assert.equal(warm.stats.earthquakes, 4);
});
test('rate limit returns a JSON 429', async (t) => {
  const s = await startApp({ env: { RATE_LIMIT_PER_MIN: '10' } }); t.after(s.close);
  let last;
  for (let i = 0; i < 12; i++) last = await s.get('/api/health');
  assert.equal(last.status, 429); assert.equal((await last.json()).error.code, 'rate_limited');
});
test('cors: only configured origins get headers', async (t) => {
  const s = await startApp({ env: { CORS_ORIGINS: 'https://app.example' } }); t.after(s.close);
  const ok = await s.get('/api/health', { headers: { origin: 'https://app.example' } });
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://app.example');
  const no = await s.get('/api/health', { headers: { origin: 'https://evil.example' } });
  assert.equal(no.headers.get('access-control-allow-origin'), null);
});
test('security headers and no x-powered-by', async (t) => {
  const s = await startApp(); t.after(s.close);
  const r = await s.get('/api/health');
  assert.equal(r.headers.get('x-powered-by'), null); assert.ok(r.headers.get('content-security-policy')); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});
test('stream: sends hello, then stats from cache', async (t) => {
  const s = await startApp(); t.after(s.close);
  await s.get('/api/earthquakes');
  const chunks = await new Promise((resolve, reject) => {
    const req = http.get(s.base + '/api/stream', (res) => {
      assert.match(res.headers['content-type'], /event-stream/);
      let buf = '';
      res.on('data', (d) => { buf += d; if (buf.includes('event: hello')) { s.stream._tick(); } if (buf.includes('event: stats')) { req.destroy(); resolve(buf); } });
    });
    req.on('error', (e) => (e.code === 'ECONNRESET' ? null : reject(e)));
    setTimeout(() => reject(new Error('stream timeout')), 4000);
  });
  assert.match(chunks, /event: hello/); assert.match(chunks, /"earthquakes":4/);
});

test('markets: when Yahoo blocks us, crypto and FX still arrive and the reason is reported', async (t) => {
  const s = await startApp({ fetchImpl: createMockFetch({ 'finance.yahoo.com': () => resp('too many requests', 429) }) }); t.after(s.close);
  const r = await s.get('/api/markets'); assert.equal(r.status, 200);
  const b = await r.json();
  assert.ok(b.items.every((x) => x.group === 'crypto' || x.group === 'fx') && b.count === 8, JSON.stringify(b.items.map((x) => x.symbol)));
  assert.match(b.meta.groups['indices+stocks+commodities (Yahoo)'], /^error: yahoo blocked/);
  const s2 = await startApp({ fetchImpl: async () => resp('x', 500) }); t.after(s2.close);
  const r2 = await s2.get('/api/markets'); assert.equal(r2.status, 503);
});
