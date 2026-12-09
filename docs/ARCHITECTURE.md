# Architecture

```
Browser ── HTTPS ──► Reverse proxy (TLS, optional CDN) ──► Meridian (one Node process)
                                                             ├─ static front end (public/)
                                                             ├─ /api/*  routes ─► service ─► cache ─► provider ─► hardened HTTP client ─► third-party source
                                                             └─ /healthz /readyz /metrics
```
No database. State lives in memory and is rebuilt from the sources: restarting is safe.

## Modules (`src/`)
| Module | Responsibility |
|---|---|
| `config.js` | The only reader of environment variables; validates and freezes configuration; fails fast. |
| `app.js` / `server.js` | Builds the Express app (injectable config, fetch, clock) / process lifecycle and graceful shutdown. |
| `middleware/` | Request context (id, access log, metrics), load shedding, guards, tiered rate limits, client-address check. |
| `routes/` | `layers` (generic layer endpoint), `meta` (health, providers, stats, ops), `above`, `osint`, `stream` (SSE). Thin: validate input → call service → shape output. |
| `services/` | `layers.js` (registry + cache), `state.js` (LIVE/STALE/PARTIAL/DEMO/UNAVAILABLE). |
| `providers/` | One file per source: `load()` fetches + normalises; `project()` applies bbox/limit per request. `index.js` wraps every provider with breaker, validation gate, empty/frozen detection and health bookkeeping. `meta.js` holds licence/limitations/expected cadence. |
| `lib/` | `http` (hardened client), `ip` (address policy), `allowed-hosts`, `cache` (bounded, stale-on-error, de-dup), `breaker`, `validate`, `geo`, `csv`, `sun`, `metrics`, `logger`, `errors`. |
| `mock/` | Sample payloads in each source's real format for offline development and tests. Demo mode only. |

## Request flow (`GET /api/earthquakes?bbox=…`)
1. Request id, access-log timer, in-flight counter → load shedding → client-address check → security headers.
2. `/api` guards (method, URL length) → CORS (if configured) → rate limit.
3. Route validates parameters strictly (unknown/repeated/over-long → 400).
4. Service asks the cache: fresh hit → return; else exactly one provider `load()` runs (concurrent requests share it).
5. Provider calls the HTTP client (allow-list, DNS pin, size/time caps) → normalises → validation gate → circuit breaker/health updated.
6. On failure: last good value is served as `STALE` until its expiry; otherwise `503 UNAVAILABLE` with a safe reason code.
7. Response carries `state`, `retrievedAt`, `observedAt`, `ageSec`, `source`, `license`, `limitations`.

## Data states
`LIVE` fresh and complete · `PARTIAL` some sub-source failed, regional fallback, or frozen-feed warning · `STALE` serving last good data after a failure · `DEMO` simulated sample data (never in production) · `UNAVAILABLE` nothing to show. The UI shows the worst relevant state and a per-provider table.

## Front end (`public/`)
`index.html` + `assets/app.css` + `assets/app.js` (one IIFE; three.js scene, story, live map) + self-hosted `vendor/`. The server stamps `meridian-mode=server` into the page so the UI knows an API is expected: if it is unreachable the UI says **UNAVAILABLE** and shows no simulated data. The standalone file keeps `standalone` and is explicitly **DEMO**. Without WebGL the globe is replaced by a plain data view.

## Scaling limits (decisions)
A single instance is sufficient for the measured load (LOADTEST.md). Rate-limit counters and caches are per instance, so **horizontal scaling requires a shared store (e.g. Redis) first**; that was deliberately not added without a measured need.
