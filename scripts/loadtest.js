// Dependency-free load generator (undici). Usage: node scripts/loadtest.js <baseUrl> <path> [connections=50] [seconds=10] [pipelining=1]
import { Pool } from 'undici';
const [base, path, conns = '50', secs = '10'] = process.argv.slice(2);
if (!base || !path) { console.error('usage: node scripts/loadtest.js <baseUrl> <path> [connections] [seconds]'); process.exit(2); }
const pool = new Pool(base, { connections: Number(conns), pipelining: 1 });
const lat = [], codes = {};
let errors = 0, bytes = 0;
const end = Date.now() + Number(secs) * 1000;
async function worker() {
  while (Date.now() < end) {
    const t0 = process.hrtime.bigint();
    try { const r = await pool.request({ path, method: 'GET' }); const b = await r.body.arrayBuffer(); bytes += b.byteLength; codes[r.statusCode] = (codes[r.statusCode] || 0) + 1; }
    catch { errors++; }
    lat.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
}
const mem0 = process.memoryUsage().rss;
const t0 = Date.now();
await Promise.all(Array.from({ length: Number(conns) }, worker));
const dur = (Date.now() - t0) / 1000;
lat.sort((a, b) => a - b);
const q = (p) => lat[Math.min(lat.length - 1, Math.floor(lat.length * p))]?.toFixed(1);
console.log(JSON.stringify({ path, connections: Number(conns), seconds: +dur.toFixed(1), requests: lat.length, rps: Math.round(lat.length / dur), p50ms: +q(0.5), p95ms: +q(0.95), p99ms: +q(0.99), maxMs: +lat[lat.length - 1].toFixed(1), statusCodes: codes, errors, MBperSec: +(bytes / 1048576 / dur).toFixed(1), clientRssDeltaMB: +((process.memoryUsage().rss - mem0) / 1048576).toFixed(1) }));
await pool.close();
