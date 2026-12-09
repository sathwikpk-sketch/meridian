/** Per-provider circuit breaker: after `threshold` consecutive failures the circuit opens for a cooldown that doubles (max 5 min). One probe is allowed when it elapses. */
export class Breaker {
  constructor({ threshold = 5, baseMs = 30000, maxMs = 300000, now = Date.now } = {}) { Object.assign(this, { threshold, baseMs, maxMs, now }); this.failures = 0; this.openUntil = 0; this.trips = 0; this.probing = false; }
  get state() { return this.openUntil > this.now() ? 'open' : this.failures >= this.threshold ? 'half-open' : 'closed'; }
  allow() {
    const s = this.state;
    if (s === 'closed') return true;
    if (s === 'half-open' && !this.probing) { this.probing = true; return true; }
    return false;
  }
  success() { this.failures = 0; this.trips = 0; this.openUntil = 0; this.probing = false; }
  failure() {
    this.failures++; this.probing = false;
    if (this.failures >= this.threshold) { this.trips++; this.openUntil = this.now() + Math.min(this.maxMs, this.baseMs * 2 ** (this.trips - 1)); }
  }
}
