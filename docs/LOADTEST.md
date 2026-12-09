# Load, soak and recovery measurements

**These are measurements, not targets.** Reproduce with `node scripts/loadtest-suite.js quick` (writes `docs/loadtest-quick.json`).

## Test conditions and assumptions (read before quoting any number)
- **Build under test:** the hardened server as of the 15 Oct run, i.e. *before* the later client-address guard and text/URL sanitisers were added (both are O(1) per request). Re-run `quick` after any change before quoting these figures.
- Run date: 2026-10-15T12:23:54.829Z; Node v22.22.2; machine: 1 x Intel(R) Xeon(R) Processor @ 2.80GHz; memory 3.9 GB. A small shared sandbox: **absolute numbers will differ on your host**; the load generator ran on the *same* machine and competed for the CPU.
- Server started as a real process in **demo mode** (no internet; providers answered from in-memory samples), `RATE_LIMIT_DISABLED=1` (benchmark-only switch, refused in production), warm caches. So this measures the server's own work (routing, validation, JSON, compression, SSE), **not** real upstream latency.
- 6 s per scenario (the 15 s "full" profile did not finish inside the sandbox's time limit, so only the quick profile is reported). Single run each: no confidence intervals.

## HTTP throughput and latency
| Scenario | Path | Conns | req/s | p50 ms | p95 ms | p99 ms | max ms | Status codes | Errors |
|---|---|---|---|---|---|---|---|---|---|
| health | /healthz | 50 | 1262 | 33 | 77.1 | 128.2 | 662.1 | {"200":7597} | 0 |
| earthquakes cached | /api/earthquakes?limit=100 | 50 | 1174 | 37.9 | 77.3 | 97.9 | 172 | {"200":7081} | 0 |
| flights cached 500 | /api/flights?limit=500 | 50 | 439 | 104.4 | 173 | 198.3 | 318.8 | {"200":2686} | 0 |
| satellites computed per request | /api/satellites?limit=200 | 20 | 763 | 22.6 | 46.3 | 90.4 | 201.7 | {"200":4593} | 0 |
| static index | / | 50 | 1322 | 31.9 | 71.7 | 98.3 | 140 | {"200":7966} | 0 |
| earthquakes 200 conns | /api/earthquakes?limit=100 | 200 | 1334 | 140.9 | 196.9 | 353.4 | 426.3 | {"200":8219} | 0 |

## Memory and connection hygiene
- Resident memory: 91 MB at start → 136 MB after all HTTP scenarios (heap growth to a plateau).
- **SSE**: 500 concurrent streams opened (RSS 136 → 136 MB), all closed (→ 136 MB), then 300 connect/disconnect cycles (→ 136 MB). The client table returns to empty (also asserted by `test/security-web.test.js`).
- **Cache-key pressure**: 3000 requests with distinct lookup subjects: RSS 136 → 136 MB; the lookup cache is capped at 1,000 entries (LRU) so memory cannot grow with attacker-chosen keys. Layer cache keys at end: 3; in-flight requests at end: 1 (the metrics request itself).

## Covered by automated tests rather than load measurement
- Request de-duplication (30 simultaneous misses → 1 upstream call), stale-on-error, recovery after the provider returns, circuit open/half-open/closed, load shedding under a burst, SSE per-IP limits and cleanup on abrupt disconnect and shutdown.

## NOT measured (do not infer from this document)
- Real upstream latency/throughput with live providers; multi-hour soak; sustained traffic beyond ~15 s; behaviour with the real 20,000-aircraft feed; TLS/proxy overhead; multi-instance behaviour; recovery *timing* of a real provider outage (circuit cool-down is 30 s → 5 min by design).
