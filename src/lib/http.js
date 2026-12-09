import { Agent, fetch as undiciFetch } from 'undici';
import { safeLookup, isIpLiteral } from './ip.js';
import { hostAllowed } from './allowed-hosts.js';

/** A failure talking to a third-party source. `code` is a stable, safe-to-expose enum; messages never contain URLs or upstream bodies. */
export class UpstreamError extends Error {
  constructor(message, { status = 502, source = 'upstream', code = 'network', cause } = {}) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
    this.source = source;
    this.code = code; // timeout | too_large | bad_status | bad_content | invalid_data | blocked | network | circuit_open | busy
    this.cause = cause;
    this.retryable = true;
  }
}
const fail = (message, source, code, retryable = false, status = 502) => Object.assign(new UpstreamError(message, { source, code, status }), { retryable });

const TYPES = {
  json: /^(application\/([\w.+-]+\+)?json|text\/(json|plain)|application\/x-ndjson)(\s*;|$)/i,
  text: /^(text\/|application\/(xml|[\w.+-]+\+xml|json|csv|rss|atom))/i,
  buffer: /^(application\/(zip|x-zip-compressed|octet-stream|gzip)|binary\/octet-stream)(\s*;|$)/i,
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Semaphore {
  constructor(max, maxWaitMs) { this.max = max; this.maxWait = maxWaitMs; this.n = 0; this.q = []; }
  async acquire(source) {
    if (this.n < this.max) { this.n++; return; }
    await new Promise((resolve, reject) => {
      const w = { resolve, timer: setTimeout(() => { this.q = this.q.filter((x) => x !== w); reject(fail('too many concurrent upstream requests', source, 'busy', false, 503)); }, this.maxWait) };
      this.q.push(w);
    });
  }
  release() { const w = this.q.shift(); if (w) { clearTimeout(w.timer); w.resolve(); } else this.n--; }
}
/** Retries are a budget, not a right: each success earns 0.1 token, each retry spends 1. When it is empty we stop retrying (no retry storms). */
class RetryBudget { constructor() { this.t = 5; } earn() { this.t = Math.min(10, this.t + 0.1); } spend() { if (this.t < 1) return false; this.t -= 1; return true; } }

/** Reads at most `max` DECODED bytes. Never trusts Content-Length; cancels the stream the moment the cap is crossed. */
export async function readLimited(res, max, source, abort, signal) {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) { abort(); throw fail('response too large', source, 'too_large'); }
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  // Belt and braces: even if a fetch implementation does not error its body stream on abort, the read loop itself gives up.
  const gone = new Promise((_, reject) => { if (signal?.aborted) reject(new Error('aborted')); else signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true }); });
  gone.catch(() => {});
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), gone]);
      if (done) break;
      total += value.byteLength;
      if (total > max) { await reader.cancel().catch(() => {}); abort(); throw fail('response too large', source, 'too_large'); }
      chunks.push(value);
    }
  } catch (e) { if (signal?.aborted) await reader.cancel().catch(() => {}); throw e; } finally { try { reader.releaseLock(); } catch { /* already released */ } }
  return Buffer.concat(chunks, total);
}

/**
 * Hardened outbound client. Every request is checked against the host allow-list and HTTPS-only policy; connections are pinned
 * to validated PUBLIC addresses; redirects are followed manually (max 3) and re-validated; bodies are size-capped while streaming;
 * time, concurrency and retries are bounded. `fetchImpl` is injectable for tests (the DNS pin then does not apply).
 */
export function createHttp(cfg, fetchImpl, hooks = {}) {
  const agent = fetchImpl ? null : new Agent({ connect: { lookup: safeLookup, timeout: Math.min(10000, cfg.timeoutMs) }, headersTimeout: cfg.timeoutMs, bodyTimeout: cfg.timeoutMs, maxRedirections: 0, pipelining: 0 });
  const doFetch = fetchImpl || ((u, o) => undiciFetch(u, { ...o, dispatcher: agent }));
  const global = new Semaphore(cfg.maxConcurrent ?? 16, 8000), heavy = new Semaphore(cfg.maxHeavy ?? 2, 30000);
  const perHost = new Map(), budgets = new Map();
  const hostSem = (h) => { let s = perHost.get(h); if (!s) { s = new Semaphore(cfg.maxPerHost ?? 4, 8000); perHost.set(h, s); } return s; };
  const budget = (h) => { let b = budgets.get(h); if (!b) { b = new RetryBudget(); budgets.set(h, b); } return b; };

  function checkUrl(raw, o, source) {
    let u;
    try { u = new URL(raw); } catch { throw fail('invalid URL', source, 'blocked'); }
    if (u.protocol !== 'https:') throw fail('only https is allowed', source, 'blocked');
    if (u.username || u.password) throw fail('credentials in URL are not allowed', source, 'blocked');
    if (u.port && u.port !== '443') throw fail('non-standard port', source, 'blocked');
    if (isIpLiteral(u.hostname)) throw fail('IP-literal hosts are not allowed', source, 'blocked');
    if (!hostAllowed(u.hostname) && !o.anyPublicHost) throw fail('host is not on the allow-list', source, 'blocked');
    return u;
  }

  async function once(url, o, source) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), o.timeoutMs);
    const abort = () => ac.abort();
    try {
      let target = checkUrl(url, o, source);
      for (let hop = 0; hop <= 3; hop++) {
        const res = await doFetch(target.href, { method: o.method, body: o.body, redirect: 'manual', signal: ac.signal, headers: { 'user-agent': cfg.userAgent, accept: '*/*', 'accept-encoding': 'gzip, br', ...o.headers } });
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
          await res.body?.cancel().catch(() => {});
          if (hop === 3) throw fail('too many redirects', source, 'blocked');
          target = checkUrl(new URL(res.headers.get('location'), target).href, o, source);
          continue;
        }
        if (!res.ok) {
          await res.body?.cancel().catch(() => {});
          const e = fail(`responded with HTTP ${res.status}`, source, 'bad_status', res.status >= 500 || res.status === 429, res.status === 429 ? 429 : 502);
          e.retryAfterMs = Math.min(5000, Number(res.headers.get('retry-after')) * 1000 || 0);
          throw e;
        }
        const ct = res.headers.get('content-type') || '';
        const pattern = o.types || TYPES[o.as];
        if (ct && pattern && !pattern.test(ct.trim())) { await res.body?.cancel().catch(() => {}); throw fail('unexpected content type', source, 'bad_content'); }
        const buf = await readLimited(res, o.maxBytes, source, abort, ac.signal);
        if (o.as === 'buffer') return buf;
        const text = buf.toString('utf8');
        if (o.as === 'text') return text;
        try { return JSON.parse(text); } catch { throw fail('invalid JSON', source, 'invalid_data'); }
      }
      throw fail('too many redirects', source, 'blocked');
    } catch (err) {
      if (err instanceof UpstreamError) throw err;
      if (ac.signal.aborted) throw fail('timed out', source, 'timeout', true);
      if (err?.cause?.code === 'EBLOCKED' || err?.code === 'EBLOCKED') throw fail('destination resolves to a non-public address', source, 'blocked');
      throw fail('network error', source, 'network', true);
    } finally { clearTimeout(timer); ac.abort(); /* guarantees no socket/stream outlives the call */ }
  }

  async function request(url, opts = {}) {
    const o = { method: 'GET', headers: {}, as: 'json', source: 'upstream', timeoutMs: cfg.timeoutMs, retries: cfg.retries, maxBytes: Math.min(opts.maxBytes ?? 10 * 1048576, cfg.maxBytes), ...opts };
    let host;
    try { host = new URL(url).hostname.toLowerCase(); } catch { throw fail('invalid URL', o.source, 'blocked'); }
    const t0 = Date.now();
    const sems = [global, hostSem(host), ...(o.heavy ? [heavy] : [])];
    for (const s of sems) await s.acquire(o.source).catch((e) => { for (const d of sems.slice(0, sems.indexOf(s))) d.release(); throw e; });
    try {
      let last;
      for (let attempt = 0; attempt <= o.retries; attempt++) {
        try {
          const out = await once(url, o, o.source);
          budget(host).earn();
          hooks.observe?.(host, 'ok', (Date.now() - t0) / 1000);
          return out;
        } catch (e) {
          last = e;
          if (!e.retryable || attempt === o.retries || !budget(host).spend()) break;
          const cap = Math.min(4000, 300 * 2 ** attempt);
          await sleep(Math.max(e.retryAfterMs || 0, Math.random() * cap)); // exponential backoff with full jitter
        }
      }
      hooks.observe?.(host, last?.code || 'error', (Date.now() - t0) / 1000);
      throw last;
    } finally { for (const s of sems) s.release(); }
  }
  return { request, json: (u, o) => request(u, { ...o, as: 'json' }), text: (u, o) => request(u, { ...o, as: 'text' }), buffer: (u, o) => request(u, { ...o, as: 'buffer' }), close: () => agent?.close() };
}
