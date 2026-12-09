/**
 * Bounded cache with stale-on-error and request de-duplication.
 *  - fresh hit: memory only        - simultaneous misses share ONE load()
 *  - load() fails: last good value is served (flagged stale) until `staleMs`
 *  - at most `maxEntries` keys (least-recently-used evicted), so user-controlled keys cannot grow memory without limit
 */
export class TTLCache {
  constructor({ now = Date.now, maxEntries = 500, hooks = {} } = {}) {
    this.store = new Map();
    this.inflight = new Map();
    this.now = now;
    this.maxEntries = maxEntries;
    this.hooks = hooks;
    this.evictions = 0;
  }
  peek(key) { return this.store.get(key) || null; }
  _set(key, rec) {
    this.store.delete(key);
    this.store.set(key, rec);
    while (this.store.size > this.maxEntries) { this.store.delete(this.store.keys().next().value); this.evictions++; }
  }
  async get(key, { ttlMs, staleMs = ttlMs * 10, load }) {
    const entry = this.store.get(key);
    if (entry && this.now() - entry.at < ttlMs) { this.store.delete(key); this.store.set(key, entry); this.hooks.hit?.(); return { value: entry.value, at: entry.at, stale: false, cached: true }; }
    if (this.inflight.has(key)) return this.inflight.get(key);
    this.hooks.miss?.();
    const job = (async () => {
      try {
        const value = await load();
        const rec = { value, at: this.now() };
        this._set(key, rec);
        return { value, at: rec.at, stale: false, cached: false };
      } catch (err) {
        const old = this.store.get(key);
        if (old && this.now() - old.at < staleMs) return { value: old.value, at: old.at, stale: true, cached: true, error: err?.code || 'error' };
        throw err;
      } finally { this.inflight.delete(key); }
    })();
    this.inflight.set(key, job);
    return job;
  }
  stats() { return { keys: this.store.size, inflight: this.inflight.size, evictions: this.evictions, maxEntries: this.maxEntries }; }
}
