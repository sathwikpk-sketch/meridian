# Meridian — Live Planetary Intelligence Map

A read-only 3D globe and live-data web application (`public/`) backed by a hardened Node.js / Express API (`src/`). It aggregates **16 free public data feeds** (flights, satellites, earthquakes, fires, ocean buoys, weather alerts, cameras, disasters, outages, world events, markets, cyber threats, and news) with satellite imagery, deep zoom, and passive OSINT lookups — **no database, no accounts, and no paid API keys required.**

## Quick Start

### Option 1: Node.js (20.18+)
```bash
npm install
npm start            # Live data -> http://localhost:3000
# or
npm run dev:mock     # Offline demo mode -> http://localhost:3000
```

### Option 2: Docker
```bash
cp .env.example .env
# Edit USER_AGENT in .env with a real contact email or URL for production
docker compose up -d --build
```

## Folder Structure

```text
meridian-api/
├── public/                 # Static frontend (served at /)
│   ├── index.html          # Main page & live map HUD
│   ├── assets/             # App logic (app.js), styles (app.css), theme boot
│   └── vendor/             # Self-hosted Three.js (r128)
├── src/                    # Node/Express backend
│   ├── server.js           # HTTP server & graceful shutdown
│   ├── app.js              # Express app, CSP/Helmet headers, routes
│   ├── config.js           # Strict environment validation
│   ├── lib/                # HTTP client, DNS pinning, IP policy, LRU cache, breaker
│   ├── middleware/         # Rate limits, load shedding, security middleware
│   ├── providers/          # 16 free data-source normalizers (flights, buoys, quakes, etc.)
│   ├── routes/             # API endpoints (/api/layers, /api/above, /api/osint, /api/stream)
│   ├── services/           # Layer caching & app state
│   └── mock/               # Deterministic fixtures for offline tests & demo mode
├── scripts/                # Smoke checks, secret scanner, load tests, browser tests
├── test/                   # 81 unit, integration & security tests
├── deploy/                 # Caddyfile for automatic HTTPS reverse proxy
├── docs/                   # Architecture, security, threat model & deployment guides
├── Dockerfile              # Multi-stage non-root Alpine image
└── docker-compose.yml      # Hardened container config (read-only FS, resource caps)
```

## Storage

Meridian is **stateless** and requires **no database**:
- **Server:** All 16 live feeds are cached in bounded in-memory LRU caches (`src/lib/cache.js`) with TTL and stale-on-error fallback.
- **Browser:** Only your theme (`light`/`dark`) and pinned globe spots are stored locally in `localStorage`.
- **When you'd need external storage:** Only if you scale beyond a single server instance and need shared rate-limiting or caching (e.g., Redis).

## Common Commands

| Command | What it does |
|---|---|
| `npm start` | Start server in live mode (`http://localhost:3000`) |
| `npm run dev:mock` | Start server in offline demo mode |
| `npm run lint` | Run ESLint (including security rules) |
| `npm test` | Run all 81 unit, integration & security tests |
| `npm run check` | Run `lint` + `test` + `scan:secrets` + `audit:prod` |
| `npm run test:live` | Test all real upstream feeds from your network |
| `node scripts/prod-smoke.js` | Verify production start-up, headers & health endpoints |

## Deployment

1. Copy `.env.example` to `.env` and set `NODE_ENV=production`, a real `USER_AGENT` (email or URL), `PUBLIC_ORIGIN=https://your-domain.com`, and `TRUST_PROXY=1`.
2. Deploy via `docker compose up -d --build` behind [deploy/Caddyfile](deploy/Caddyfile), or directly from the [Dockerfile](Dockerfile) on Render, Railway, or Fly.io.
3. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) for full details.
