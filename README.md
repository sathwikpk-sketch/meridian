# Meridian: live planetary data map

A read-only web app: a 3D globe and story front end (`public/`) backed by a small Node/Express API that gathers **free public data feeds**, validates them, caches them and reports how fresh and complete each one is. No database, no accounts, no paid keys required.

## Honest status
| | |
|---|---|
| Built and verified here | API, front end, 81 backend tests, 12 production-mode smoke checks, browser tests (CSP, hostile-data/XSS, honest states, responsive layout, keyboard, accessibility, no-WebGL), load measurements, lint, secret scan, `npm audit` = 0 |
| **Not** verified here | Docker image build/scan, a CI run, real public deployment, live providers *after* the stricter client |
| Verdict | **Ready with documented limitations**: suitable for a staging deployment; clear the "external gates" in `docs/PRODUCTION_CHECKLIST.md` before a public launch |

## Quick start (Windows / Mac / Linux)
Install Node 20.18+ from https://nodejs.org, then in this folder (the one containing `package.json`):
```bash
npm install
npm run dev:mock     # DEMO mode: simulated data, works offline  -> http://localhost:3000  (banner says DEMO)
npm run test:live    # calls every real source once from YOUR network and prints OK/FAIL
cp .env.example .env # then edit USER_AGENT (real contact) for production
NODE_ENV=production npm start   # real data. Refuses to start on invalid config or demo mode.
```
Docker: `docker compose up -d --build` (see `docs/DEPLOYMENT.md`).

## Commands
| | |
|---|---|
| `npm test` | 81 offline, deterministic tests (unit, integration, security) |
| `npm run lint` | ESLint incl. security rules (no eval, no implied eval...) |
| `npm run check` | lint + tests + secret scan + runtime audit |
| `node scripts/prod-smoke.js` | starts the real process in production mode: start-up validation, endpoints, graceful shutdown |
| `node scripts/browser-tests.js` | browser suite (needs `npm i --no-save puppeteer-core@23` and Chrome or `@sparticuz/chromium`) |
| `node scripts/loadtest-suite.js quick` | measured load/soak profile |
| `npm run scan:secrets`, `npm run sbom`, `npm run audit:prod` | supply-chain checks |

## API (read-only)
`GET /api/<layer>?bbox=minLon,minLat,maxLon,maxLat&limit=N` for `flights, military, satellites, earthquakes, fires, events, spaceWeather, alerts, cctv, cyber, disasters, gdelt, markets, outages, news` · `/api/providers` (state, age, limitations, safe failure codes) · `/api/above?lat=&lon=` · `/api/osint/<tool>?q=` (9 passive lookups) · `/api/flight-route?callsign=` · `/api/stream` (SSE) · `/api/layers` · `/api/stats` · `/api/health` · `/healthz` `/readyz` `/metrics`.
Every layer returns `state` (`LIVE | STALE | PARTIAL | DEMO | UNAVAILABLE`), `retrievedAt`, `observedAt`, `ageSec`, `source`, `license`, `limitations`. Errors always look like `{ "error": { "code", "message" } }`.

## Documentation
`docs/SECURITY.md` · `THREAT_MODEL.md` · `ARCHITECTURE.md` · `DEPLOYMENT.md` · `OPERATIONS.md` · `PRODUCTION_CHECKLIST.md` · `PROVIDER_STATUS.md` · `LOADTEST.md` · `FINDINGS.md` · `COVERAGE.md` (compared with the open-source OSIRIS project, MIT, credited in `THIRD_PARTY_NOTICES.md`).

## Configuration
Everything is environment-driven and validated at start-up (`.env.example` lists every variable). Production **refuses**: `MOCK_UPSTREAM=1`, `RATE_LIMIT_DISABLED=1`, wildcard CORS, and a placeholder `USER_AGENT`.

## Important limits
Third-party data may be delayed, incomplete or wrong; positions of satellites are model estimates; fallback flight coverage is regional; cameras cover only the listed regions; **not for navigation, trading or emergency decisions.** One instance only until a shared rate-limit store is added.

## Troubleshooting
| You see | Fix |
|---|---|
| `Cannot find package ...` | run `npm install` inside the folder containing `package.json` |
| `Invalid configuration: ...` and exit code 78 | fix the listed variables (nothing is silently defaulted) |
| `EADDRINUSE` | another program uses the port: set `PORT=3100` |
| A layer shows UNAVAILABLE/STALE | open the Data tab or `/api/providers`; the `failureCode` says why (`blocked`, `bad_content`, `bad_status`, `timeout`...) |
| Map shows "DEMO" | the API is running with `MOCK_UPSTREAM=1`: that is simulated data by design |
