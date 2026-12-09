/** Minimal in-process metrics, exported in Prometheus text format. No external service needed. */
const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30];
export class Metrics {
  constructor() { this.counters = new Map(); this.hists = new Map(); this.gauges = new Map(); }
  _k(name, labels) { return `${name}{${Object.entries(labels || {}).sort().map(([k, v]) => `${k}="${String(v).replace(/[\\"\n]/g, '_')}"`).join(',')}}`; }
  inc(name, labels, n = 1) { const k = this._k(name, labels); this.counters.set(k, (this.counters.get(k) || 0) + n); }
  observe(name, labels, v) { const k = this._k(name, labels); let h = this.hists.get(k); if (!h) { h = { b: new Array(BUCKETS.length).fill(0), sum: 0, count: 0 }; this.hists.set(k, h); } BUCKETS.forEach((le, i) => { if (v <= le) h.b[i]++; }); h.sum += v; h.count++; }
  gauge(name, labels, v) { this.gauges.set(this._k(name, labels), v); }
  render(extra = {}) {
    const lines = [];
    for (const [k, v] of this.counters) lines.push(`${k} ${v}`);
    for (const [k, v] of this.gauges) lines.push(`${k} ${v}`);
    for (const [k, h] of this.hists) {
      const [name, rest] = [k.slice(0, k.indexOf('{')), k.slice(k.indexOf('{') + 1, -1)], sep = rest ? ',' : '';
      BUCKETS.forEach((le, i) => lines.push(`${name}_bucket{${rest}${sep}le="${le}"} ${h.b[i]}`));
      lines.push(`${name}_bucket{${rest}${sep}le="+Inf"} ${h.count}`, `${name}_sum{${rest}} ${h.sum}`, `${name}_count{${rest}} ${h.count}`);
    }
    for (const [k, v] of Object.entries(extra)) lines.push(`${k} ${v}`);
    return lines.join('\n') + '\n';
  }
}
