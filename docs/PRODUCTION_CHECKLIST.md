# Production checklist

Legend: **[x]** verified by an automated check or measurement in this repository · **[~]** partly verified / defined but not executed · **[ ]** not verified (needs something outside the build environment).

## Acceptance criteria
- [x] Installs reproducibly from a clean environment — `npm ci` from the lockfile (used to restore and re-test this repo).
- [~] Production build succeeds — there is no compile step (plain Node + static files); the **Docker image build** is defined but **[ ] not executed** (Docker unavailable in the build environment; CI job `container` does it).
- [x] Complete applicable test suite passes — 81 backend tests, 12 production smoke checks, browser groups (see PROVIDER/REPORT numbers in the final report).
- [x] No known unresolved critical/high issue — `npm audit` = 0 (runtime and dev); all High findings in FINDINGS.md fixed with regression tests.
- [x] Upstream response-size enforcement works while streaming — `security-net` (no / lying / huge `Content-Length`, decoded-bomb).
- [x] External and user-controlled data cannot execute HTML/JS — no HTML sinks, server sanitising, strict CSP; browser `xss` group (hostile pins, headlines, places, URLs, storage).
- [x] SSRF and special-purpose address validation tested — 43 blocked / 11 allowed / 19 malformed forms, rebinding, redirects, over HTTP.
- [x] Rate limits, caches, streams and memory bounded — tiered limits, LRU caps, SSE caps; load test (500 SSE, 3,000 unique keys, flat RSS).
- [x] Demo data is never presented as live — states, banner, production refuses `MOCK_UPSTREAM`, server-hosted UI never simulates; browser `state` group.
- [~] Every provider reports accurate freshness and failure states — proven with mocked providers (success, failure, stale, partial, frozen, circuit). **[ ] Real providers must be re-verified after the stricter client** (`npm run test:live`).
- [x] A provider outage does not crash unrelated features — `security-web` (circuit, stale, per-layer 503).
- [ ] Docker builds and starts with production configuration — **not verified here.** The real server process *was* started in production mode and drained gracefully (`scripts/prod-smoke.js`).
- [x] Logs do not leak secrets/subjects — redaction tests; route-template logging.
- [x] Responsive layouts, accessibility basics and essential interactions work — browser `layout` (4 viewports), `keyboard`, `a11y` (axe: 0 serious/critical, both themes, both views), `nogl`.
- [~] CI validates the release artifact — workflow written (`.github/workflows/ci.yml`: install, lint, tests, smoke, audit, SBOM, secret scan, browser, container build + Trivy) but **[ ] never executed on a CI runner.**
- [~] Load and recovery tests recorded — measured quick profile in LOADTEST.md; recovery logic covered by tests; **[ ] no soak or real-provider recovery timing.**
- [~] Deployment and rollback documented — DEPLOYMENT.md / OPERATIONS.md; **[ ] never executed on a real host.**
- [x] No placeholder falsely presented as finished — Docs/Contact placeholders removed; limits stated per layer.
- [x] Remaining limitations disclosed — below and in each document.

## External gates before a public launch (cannot be done from the build environment)
1. [ ] `docker build` + run + `docker exec id -u` ≠ 0 + Trivy scan clean (CI job does it).
2. [ ] `npm run test:live` on a connected host: all providers OK (note any `blocked`/`bad_content` codes; adjust allow-list/types only after confirming legitimacy).
3. [ ] One CI run green on the default branch (includes gitleaks over full history).
4. [ ] Deploy to staging behind HTTPS; check `/api/health` says `mode: live`, security headers present, SSE unbuffered through the proxy, a 30-minute soak with `/metrics` watched.
5. [ ] Pin the Docker base image by digest; set up alerts from OPERATIONS.md; decide the shared rate-limit store if more than one instance is wanted.

## Known limitations (accepted, documented)
- Per-instance rate limits and caches (single-instance topology only).
- `style-src-attr 'unsafe-inline'` remains for inline `style=""` attributes (no script execution possible through it).
- Google Fonts stylesheet and third-party camera images disclose visitor IPs to those operators.
- axe reports 2–3 *moderate* "content outside landmarks" notes (decorative overlays/guide bubble).
- Yahoo market data is an unofficial endpoint and may be blocked; crypto and FX still work independently.
- Provider data can be wrong, delayed or incomplete; the UI and docs say so. Not for safety-critical use.
