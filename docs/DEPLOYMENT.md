# Deployment

**Chosen architecture (simplest that fits the measured load):** one Docker container on a small VM (1 vCPU / ≥ 1 GB RAM) with **Caddy** in front for automatic HTTPS. No database, no queue, no extra services.
> **Status: not deployed.** Nothing here was run against a real host from the build environment. Follow the steps and tick the checklist in PRODUCTION_CHECKLIST.md.

## 1. Prerequisites
A domain you control, a VM with Docker + Compose, ports 80/443 open (the app port 3000 is bound to localhost only).

## 2. Configure
```bash
cp .env.example .env
# edit: USER_AGENT (real contact), TRUST_PROXY=1, PUBLIC_ORIGIN=https://your.domain, METRICS_TOKEN=$(openssl rand -hex 24)
```
Required in production: `USER_AGENT` with a real e-mail/URL. Start-up **fails** (exit 78) with a list of problems if configuration is invalid, if `MOCK_UPSTREAM=1`, if `CORS_ORIGINS=*`, or if `RATE_LIMIT_DISABLED=1`. Optional keys: `OPENSKY_CLIENT_ID/SECRET` (both), `FIRMS_API_KEY`.

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | development | `production` enables HSTS/upgrade-insecure-requests and strict validation |
| `PORT`, `HOST` | 3000, 0.0.0.0 | bind address |
| `TRUST_PROXY` | 0 | number of proxies in front (1 with Caddy) |
| `CORS_ORIGINS` | empty | extra browser origins (explicit list) |
| `PUBLIC_ORIGIN` | empty | https origin of the site (CSP connect-src) |
| `METRICS_TOKEN` | empty | enables `/metrics` (≥ 24 chars) |
| limits | see `.env.example` | rate limits, concurrency, SSE, timeouts, size caps |

## 3. Build and run
```bash
docker compose up -d --build
curl -fs http://127.0.0.1:3000/healthz && curl -fs http://127.0.0.1:3000/readyz
```
The image: multi-stage, `npm ci --omit=dev`, runtime contains only `src/`, `public/`, `node_modules` (production), non-root `node` user, read-only root filesystem in compose, all capabilities dropped, `no-new-privileges`, 512 MB / 1 CPU / 200 PIDs, `HEALTHCHECK` on `/healthz`, exec-form `CMD` so SIGTERM reaches Node.

## 4. HTTPS
Install Caddy, copy `deploy/Caddyfile` to `/etc/caddy/Caddyfile`, set your domain, `systemctl reload caddy`. Caddy obtains and renews the certificate. `flush_interval -1` keeps the SSE stream unbuffered. Check: `curl -sI https://your.domain | grep -i strict-transport`.

## 5. Verify the release
```bash
curl -s https://your.domain/api/health              # {"status":"ok","mode":"live",...}  (mode must NOT be "demo")
curl -s https://your.domain/api/providers | head    # per-source state; first calls may show UNKNOWN until loaded
```
Open the site: the data tag must read **Live data** (or an honest Partial/Stale), never "DEMO".
On your own network run `npm run test:live` once to confirm each real source answers.

## 6. Staging → production
Run the same image tag in staging with the same `.env` shape; promote by re-tagging, not rebuilding. CI builds, tests and scans the artifact that is deployed (`.github/workflows/ci.yml`).

## 7. Rollback
```bash
docker tag meridian-api:local meridian-api:prev-$(date +%F)   # before every upgrade
# if the new release misbehaves:
docker compose down && docker tag meridian-api:prev-YYYY-MM-DD meridian-api:local && docker compose up -d
```
The service is stateless; rollback never needs data recovery. Confirm with `/readyz` and the Data tab.

## 8. Platforms
Any host that runs a Node 20+ process or an OCI image works (Fly.io, Render, Railway, a VPS). If the platform terminates TLS, set `TRUST_PROXY` to the proxy count and keep one instance until a shared rate-limit store is added.
