// Calls every real upstream ONCE and reports what works from THIS machine / network.
//   npm run test:live
import { loadConfig } from '../src/config.js';
import { createHttp } from '../src/lib/http.js';
import { buildRegistry } from '../src/providers/index.js';

const cfg = loadConfig({ ...process.env, MOCK_UPSTREAM: '0' });
const ctx = { cfg, http: createHttp(cfg.http), now: Date.now, health: {}, log: () => {} };
const registry = buildRegistry(ctx);
let failed = 0;
for (const p of registry.values()) {
  const t0 = Date.now();
  try {
    const d = await p.load();
    const n = p.id === 'satellites' ? d.elements.length : d.items.length;
    console.log(`  OK    ${p.id.padEnd(13)} ${String(n).padStart(6)} items  ${String(Date.now() - t0).padStart(5)} ms   ${p.source}`);
    for (const m of [d.meta?.sources, d.meta?.groups]) for (const [k, v] of Object.entries(m || {})) if (typeof v === 'string') console.log(`          ! part failed: ${k}: ${v}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL  ${p.id.padEnd(13)} ${e.message}`);
  }
}
console.log(failed ? `\n${failed} source(s) failed. The API still runs; failing layers return HTTP 503 until the source recovers.` : '\nAll sources reachable.');
process.exit(failed ? 1 : 0);
