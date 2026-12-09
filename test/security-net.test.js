import test from 'node:test';
import assert from 'node:assert/strict';
import dns from 'node:dns';
import { createHttp, UpstreamError } from '../src/lib/http.js';
import { classifyIp, isPublicIp, safeLookup, parseIPv6 } from '../src/lib/ip.js';
import { hostAllowed } from '../src/lib/allowed-hosts.js';
import { TTLCache } from '../src/lib/cache.js';
import { Breaker } from '../src/lib/breaker.js';
import { redact } from '../src/lib/logger.js';
import { cleanItems, sane, strictQuery, intParam } from '../src/lib/validate.js';
import { loadConfig } from '../src/config.js';
import { resp } from './helpers.js';

const cfg = { ...loadConfig({ NODE_ENV: 'test' }).http, retries: 0 };
const OK = 'https://api.github.com/x';
const stream = (chunks, { delayMs = 0, onCancel } = {}) => new ReadableStream({
  async pull(c) { if (!chunks.length) return c.close(); if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); c.enqueue(chunks.shift()); },
  cancel() { onCancel?.(); },
});
const mk = (body, init = {}) => new Response(body, { status: 200, headers: { 'content-type': 'text/plain', ...init.headers }, ...init });

test('ip policy: every special-purpose range and bypass encoding is rejected, public addresses pass', () => {
  const blocked = ['127.0.0.1', '127.255.255.254', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '100.127.255.255', '0.0.0.0', '0.1.2.3', '224.0.0.1', '239.255.255.255', '240.0.0.1', '255.255.255.255',
    '192.0.2.5', '198.51.100.7', '203.0.113.9', '198.18.0.1', '198.19.255.255', '192.0.0.8', '192.88.99.1', '::1', '::', 'fe80::1', 'febf::1', 'fc00::1', 'fd12:3456::1', 'ff02::1', '2001:db8::1', '2001:db8:ffff::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1',
    '::ffff:a00:1', '::ffff:169.254.169.254', '::127.0.0.1', '64:ff9b::7f00:1', '64:ff9b::808:808', '2002:7f00:1::1', '2001::1', '100::1', 'fec0::1', '0:0:0:0:0:ffff:7f00:1', '3fff::1'];
  const open = ['8.8.8.8', '1.1.1.1', '172.32.0.1', '172.15.255.255', '100.128.0.1', '11.0.0.1', '223.255.255.255', '2606:4700:4700::1111', '2a00:1450:4001::200e', '::ffff:8.8.8.8', '93.184.216.34'];
  const junk = ['127.1', '0x7f.0.0.1', '2130706433', '017700000001', '010.0.0.1', '08.8.8.8', 'localhost', '[::1]', '::1%lo', ' 8.8.8.8', '8.8.8.8 ', '8.8.8.8/32', '1.2.3', '1.2.3.4.5', '::g', '', '8.8.8.8\n', '１２７.0.0.1', '1e3.0.0.1'];
  for (const a of blocked) assert.equal(isPublicIp(a), false, `must block ${a}`);
  for (const a of open) assert.equal(isPublicIp(a), true, `must allow ${a}`);
  for (const a of junk) assert.equal(isPublicIp(a), false, `must reject ${JSON.stringify(a)}`);
  assert.equal(classifyIp('::ffff:127.0.0.1').public, false); assert.match(classifyIp('::ffff:127.0.0.1').reason, /mapped/);
  assert.equal(parseIPv6('::ffff:1.2.3.4')[15], 4);
});
test('dns pin: a hostname that resolves to a private address is refused at connect time', async () => {
  const err = await new Promise((r) => safeLookup('localhost', {}, (e) => r(e)));
  assert.equal(err?.code, 'EBLOCKED');
  const orig = dns.lookup;
  dns.lookup = (h, o, cb) => cb(null, [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }]); // rebinding: one public + one private answer
  try { assert.equal((await new Promise((r) => safeLookup('rebind.example', { all: true }, (e) => r(e))))?.code, 'EBLOCKED'); } finally { dns.lookup = orig; }
});
test('allow-list: only approved hosts, https only, no credentials/ports/IP literals - and fetch is never called', async () => {
  let calls = 0;
  const http = createHttp(cfg, async () => { calls++; return resp({ ok: 1 }); });
  for (const u of ['https://evil.example/x', 'http://api.github.com/x', 'https://user:pw@api.github.com/x', 'https://api.github.com:8443/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://169.254.169.254/latest/meta-data/', 'https://api.github.com.evil.example/x', 'ftp://api.github.com/x', 'file:///etc/passwd', 'not a url', 'https://API.GITHUB.COM.evil.example/'])
    await assert.rejects(() => http.json(u, { source: 't' }), (e) => e instanceof UpstreamError && e.code === 'blocked', u);
  assert.equal(calls, 0);
  assert.equal(hostAllowed('api.github.com'), true); assert.equal(hostAllowed('EVIL.api.github.com'), false);
  assert.deepEqual(await http.json(OK, { source: 't' }), { ok: 1 });
});
test('redirects: followed manually, re-validated each hop, capped at 3', async () => {
  const hop = (loc) => new Response(null, { status: 302, headers: { location: loc } });
  const seen = [];
  const run = (fn, o = {}) => createHttp(cfg, async (u, init) => { seen.push(u); assert.equal(init.redirect, 'manual'); return fn(u); }).json(OK, { source: 't', ...o });
  await assert.rejects(() => run(() => hop('https://evil.example/steal')), (e) => e.code === 'blocked');
  await assert.rejects(() => run(() => hop('http://api.github.com/downgrade')), (e) => e.code === 'blocked');
  await assert.rejects(() => run(() => hop('https://169.254.169.254/latest')), (e) => e.code === 'blocked');
  await assert.rejects(() => run(() => hop('https://evil.example/x'), { anyPublicHost: true }).then(() => { throw new Error('should have failed on json'); }).catch((e) => { assert.notEqual(e.code, 'blocked'); throw e; }), () => true); // anyPublicHost permits other PUBLIC https hosts...
  await assert.rejects(() => run(() => hop('https://127.0.0.1/x'), { anyPublicHost: true }), (e) => e.code === 'blocked'); // ...but never IP literals
  await assert.rejects(() => run(() => hop('/loop')), (e) => e.code === 'blocked'); // endless redirect loop
  seen.length = 0;
  let n = 0;
  assert.deepEqual(await run((u) => (++n < 3 ? hop('/next') : resp({ final: true }))), { final: true });
  assert.ok(seen.every((u) => u.startsWith('https://api.github.com/')));
});
test('size cap is enforced WHILE STREAMING: no content-length, lying content-length, huge declared length', async () => {
  const MB = new Uint8Array(1048576);
  let cancelled = 0, aborted = false;
  const http = createHttp({ ...cfg, maxBytes: 1048576 }, async (u, init) => { init.signal.addEventListener('abort', () => { aborted = true; }); return mk(stream([MB, MB, MB], { onCancel: () => { cancelled++; } })); });
  await assert.rejects(() => http.text(OK, { source: 't', maxBytes: 1048576 }), (e) => e.code === 'too_large');
  assert.equal(cancelled, 1, 'stream must be cancelled'); assert.equal(aborted, true, 'request must be aborted');
  const liar = createHttp({ ...cfg, maxBytes: 1048576 }, async () => mk(stream([MB, MB]), { headers: { 'content-length': '10' } }));
  await assert.rejects(() => liar.text(OK, { source: 't' }), (e) => e.code === 'too_large'); // a small declared length is not trusted
  let reads = 0;
  const huge = createHttp({ ...cfg, maxBytes: 1048576 }, async () => mk(new ReadableStream({ pull(c) { reads++; c.enqueue(MB); } }), { headers: { 'content-length': '999999999' } }));
  await assert.rejects(() => huge.text(OK, { source: 't' }), (e) => e.code === 'too_large'); assert.ok(reads <= 1, 'must not consume a body declared too large (1 = the stream engine own pre-fill)');
});
test('compressed-bomb defence: the cap applies to DECODED bytes read from the stream', async () => {
  const chunk = new Uint8Array(65536).fill(65); // stands in for the decoder output of a tiny gzip body
  const http = createHttp({ ...cfg, maxBytes: 200000 }, async () => mk(stream(Array.from({ length: 1000 }, () => chunk), { delayMs: 0 }), { headers: { 'content-encoding': 'gzip', 'content-length': '2048' } }));
  await assert.rejects(() => http.text(OK, { source: 't' }), (e) => e.code === 'too_large');
});
test('timeouts: a slow stream is aborted and releases its resources', async () => {
  let aborted = false;
  const http = createHttp({ ...cfg, timeoutMs: 1000 }, async (u, init) => { init.signal.addEventListener('abort', () => { aborted = true; }); return mk(stream([new Uint8Array(10), new Uint8Array(10), new Uint8Array(10)], { delayMs: 600 })); });
  const t0 = Date.now();
  await assert.rejects(() => http.text(OK, { source: 't', timeoutMs: 1000 }), (e) => e.code === 'timeout');
  assert.ok(Date.now() - t0 < 2500); assert.equal(aborted, true);
  const hang = createHttp(cfg, (u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')))));
  await assert.rejects(() => hang.json(OK, { source: 't', timeoutMs: 300 }), (e) => e.code === 'timeout'); // never-answering server
});
test('content types: HTML/captcha pages are not accepted as JSON; JSON served as text/plain is', async () => {
  await assert.rejects(() => createHttp(cfg, async () => resp('<html>blocked</html>', 200, 'text/html')).json(OK, { source: 't' }), (e) => e.code === 'bad_content');
  assert.deepEqual(await createHttp(cfg, async () => resp('{"a":1}', 200, 'text/plain; charset=utf-8')).json(OK, { source: 't' }), { a: 1 });
  assert.deepEqual(await createHttp(cfg, async () => resp('{"a":1}', 200, 'application/geo+json')).json(OK, { source: 't' }), { a: 1 });
  await assert.rejects(() => createHttp(cfg, async () => resp('x', 200, 'application/json')).buffer(OK, { source: 't' }), (e) => e.code === 'bad_content');
  await assert.rejects(() => createHttp(cfg, async () => resp('{"__proto__":{"x":1}', 200)).json(OK, { source: 't' }), (e) => e.code === 'invalid_data'); // malformed JSON
});
test('retries: exponential back-off is bounded by a per-host retry budget (no retry storms)', async () => {
  let calls = 0;
  const http = createHttp({ ...cfg, retries: 1 }, async () => { calls++; return resp('x', 503); });
  for (let i = 0; i < 8; i++) await http.json(OK, { source: 't' }).catch(() => {});
  assert.equal(calls, 13, '5 retries from the budget, then single attempts'); // 8 requests + 5 budgeted retries
});
test('concurrency: per-host and global limits hold under a burst', async () => {
  let live = 0, peak = 0;
  const http = createHttp({ ...cfg, maxPerHost: 3, maxConcurrent: 10 }, async () => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 40)); live--; return resp({ ok: 1 }); });
  await Promise.all(Array.from({ length: 20 }, () => http.json(OK, { source: 't' })));
  assert.equal(peak, 3);
});
test('cache: bounded (LRU), de-duplicates, stale on error, recovers', async () => {
  const c = new TTLCache({ maxEntries: 50 });
  for (let i = 0; i < 500; i++) await c.get(`k${i}`, { ttlMs: 1e6, load: async () => i });
  assert.ok(c.stats().keys <= 50 && c.stats().evictions >= 450);
  let loads = 0, t = 0, fail = false;
  const d = new TTLCache({ now: () => t });
  const load = async () => { loads++; await new Promise((r) => setTimeout(r, 10)); if (fail) throw new Error('x'); return loads; };
  await Promise.all(Array.from({ length: 30 }, () => d.get('a', { ttlMs: 100, staleMs: 1000, load })));
  assert.equal(loads, 1);
  t = 200; fail = true; assert.equal((await d.get('a', { ttlMs: 100, staleMs: 1000, load })).stale, true);
  fail = false; t = 400; const rec = await d.get('a', { ttlMs: 100, staleMs: 1000, load }); assert.equal(rec.stale, false);
});
test('circuit breaker: opens after repeated failures, probes, closes on success', () => {
  let t = 0; const b = new Breaker({ threshold: 3, baseMs: 1000, now: () => t });
  for (let i = 0; i < 3; i++) { assert.equal(b.allow(), true); b.failure(); }
  assert.equal(b.state, 'open'); assert.equal(b.allow(), false);
  t = 1500; assert.equal(b.state, 'half-open'); assert.equal(b.allow(), true); assert.equal(b.allow(), false); b.failure(); assert.equal(b.state, 'open');
  t = 4000; assert.equal(b.allow(), true); b.success(); assert.equal(b.state, 'closed');
});
test('logging: secrets and lookup subjects are redacted', () => {
  const r = redact({ authorization: 'Bearer abc.def', q: 'victim.example.com', note: 'GET /x?api_key=SECRET123&a=1 with Bearer zzz.yyy', nested: { password: 'p', ok: 'fine' } });
  const s = JSON.stringify(r);
  assert.ok(!/SECRET123|abc\.def|victim\.example|zzz\.yyy|"p"/.test(s), s); assert.match(s, /fine/);
});
test('validation: coordinates, timestamps, duplicates, numbers, query strictness', () => {
  const now = Date.parse('2026-10-11T00:00:00Z');
  const { items, invalid, duplicate } = cleanItems([{ id: 1, lat: 10, lon: 20, t: '2026-10-10T00:00:00Z', alt: Infinity }, { id: 1, lat: 10, lon: 20 }, { id: 2, lat: 91, lon: 0 }, { id: 3, lat: 0, lon: 181 }, { id: 4, lat: NaN, lon: 0 }, { id: 5, lat: 1, lon: 1, t: '1970-01-01T00:00:00Z' }, { id: 6, lat: 1, lon: 1, t: '2099-01-01T00:00:00Z' }, null, 'x'], { now });
  assert.equal(items.length, 3); assert.equal(invalid, 5); assert.equal(duplicate, 1);
  assert.equal(items[0].alt, null); assert.equal(items.find((i) => i.id === 5).t, null); assert.equal(items.find((i) => i.id === 6).t, null);
  assert.equal(sane('2026-10-10T00:00:00Z', now) !== null, true); assert.equal(sane('garbage', now), null);
  assert.throws(() => strictQuery({ evil: '1' }, ['a']), /Unknown/); assert.throws(() => strictQuery({ a: ['1', '2'] }, ['a']), /once/); assert.throws(() => strictQuery({ a: 'x'.repeat(201) }, ['a']), /long/);
  assert.equal(intParam(undefined, { name: 'n', min: 1, max: 5, def: 3 }), 3); assert.throws(() => intParam('0', { name: 'n', min: 1, max: 5 })); assert.throws(() => intParam('1e3', { name: 'n', min: 1, max: 5 })); assert.throws(() => intParam('6', { name: 'n', min: 1, max: 5 }));
});
test('config: production refuses demo data, wildcard CORS and placeholder contact', () => {
  const base = { NODE_ENV: 'production', USER_AGENT: 'Meridian (mailto:ops@meridian.org)' };
  assert.doesNotThrow(() => loadConfig(base));
  assert.throws(() => loadConfig({ ...base, MOCK_UPSTREAM: '1' }), /MOCK_UPSTREAM/);
  assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: '*' }), /CORS/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production' }), /USER_AGENT/);
  assert.throws(() => loadConfig({ ...base, METRICS_TOKEN: 'short' }), /METRICS_TOKEN/);
  assert.throws(() => loadConfig({ ...base, CORS_ORIGINS: 'javascript:alert(1)' }), /origin/);
});
