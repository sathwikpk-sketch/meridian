# Threat model

## Assets
1. **Integrity and honesty of displayed data** (users may act on it). 2. **Availability** of the site. 3. **Server resources** (memory, sockets, outbound reputation / provider quotas). 4. **Visitor privacy** (IP addresses, lookup subjects). 5. Optional **provider credentials** (OpenSky, FIRMS) and the metrics token.

## Trust boundaries
`Browser` ⟷ `Reverse proxy (TLS)` ⟷ `Meridian API (Node)` ⟷ `Third-party providers`. Everything arriving from the browser **and from providers** is untrusted. The proxy and host OS are trusted but outside this repository.

## Actors
Anonymous internet user; malicious/compromised data provider (or network attacker between us and a provider); automated abuser/scraper; curious researcher probing for SSRF.

## Threats and mitigations
| # | Threat | Mitigation | Residual |
|---|---|---|---|
| T1 | SSRF via OSINT inputs or redirects to reach internal services / cloud metadata | Allow-list, https-only, validated redirects, DNS pinning, full special-purpose address policy, input normalisation | Allow-listed providers themselves could be compromised (then only their *content* is hostile, see T3). Real-DNS pinning not exercised in CI. |
| T2 | Memory/CPU exhaustion by giant, slow, compressed or endless upstream bodies | Streaming byte cap on decoded data, timeouts, per-host/global/heavy concurrency, circuit breaker | Many large providers concurrently ≈ up to `UPSTREAM_MAX_HEAVY × 80 MB`; size the container ≥ 512 MB. |
| T3 | Stored/reflected XSS from feed text, titles, URLs, localStorage | No HTML sinks; textContent; server strips tags and non-http(s) URLs; strict CSP forbids inline script/eval | `style-src-attr 'unsafe-inline'` remains (inline `style=""`); CSS injection cannot execute script. |
| T4 | Data poisoning / misleading display (wrong coordinates, future timestamps, frozen feeds, empty feed shown as "live") | Validation gate, dedupe, empty = failure, frozen detection, explicit states, per-layer limitations, observed vs retrieved time | A provider that publishes plausible but false data cannot be detected. UI says data may be wrong. |
| T5 | Request flooding / resource exhaustion of our API | Tiered rate limits, load shedding (503), connection and header limits, SSE caps (total, per-IP, lifetime, backpressure), bounded caches | Per-instance limits; volumetric DDoS must be handled by the proxy/CDN/host. |
| T6 | Cache-key explosion | LRU caps, strict input normalisation | – |
| T7 | Abuse of OSINT tools as a proxy or to enumerate people | Passive public lookups only, strict validation, low quotas, no caching by clients, not logged | Third parties see the subject. Operators must follow each source's terms. |
| T8 | Secret leakage (repo, logs, errors, image layers) | Env-only secrets, redaction, generic errors, `.dockerignore`, scanners in CI | Secrets in the host environment are the operator's responsibility. |
| T9 | Supply-chain compromise | Lockfile, `npm ci`, audit, Dependabot, SBOM, self-hosted front-end libs, minimal image, non-root | A malicious new version could pass until audited; pin image by digest. |
| T10 | Spoofed client address (`X-Forwarded-For`) to dodge limits or slow parsing | `TRUST_PROXY` is a hop count (default 0); malformed addresses rejected before rate limiting | Misconfigured `TRUST_PROXY` lets clients spoof their IP. |
| T11 | Clickjacking, MIME sniffing, referrer leakage, mixed content | `frame-ancestors 'none'`, nosniff, no-referrer, HSTS, upgrade-insecure-requests | – |
| T12 | Demo data mistaken for live | States + banner; production refuses `MOCK_UPSTREAM`; server-hosted page never simulates | A deployer who sets `NODE_ENV=development` publicly would see DEMO banners (by design, unmistakable). |

## Out of scope
Account security (no accounts), payment data, user-generated content storage, and the third-party providers' own security.
