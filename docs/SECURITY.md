# Security

Meridian is a **read-only** public web application. It stores no user accounts, no passwords and no personal data on the server. Its main risks are (1) what it fetches from third parties, (2) what it renders from them, and (3) resource abuse.

## Controls (mapped to OWASP Top 10 2021)
| Area | Controls | Where |
|---|---|---|
| A01 Access control | Read-only API (`GET/HEAD/OPTIONS` only; others 405). `/metrics` needs a bearer token and is disabled without one (constant-time compare). No credentials/cookies are ever used, so CORS never allows credentials. | `middleware/common.js`, `routes/meta.js`, `app.js` |
| A02 Crypto / transport | Production sends HSTS (1 year, includeSubDomains) and `upgrade-insecure-requests`; TLS is terminated by the reverse proxy (see DEPLOYMENT.md). All upstream calls are https-only. | `app.js`, `lib/http.js` |
| A03 Injection / XSS | Zero HTML-string sinks in the front end (`textContent` / DOM builders only). Server removes tags, control and bidi characters from external text and drops any non-http(s) URL. Strict query schema (unknown, repeated, nested or over-long parameters are rejected). | `public/assets/app.js`, `providers/common.js`, `lib/validate.js` |
| A04 Insecure design | Every external source is treated as hostile and unreliable: allow-list, size/time/concurrency budgets, validation gate, circuit breaker, stale-with-expiry. | `lib/http.js`, `providers/index.js` |
| A05 Misconfiguration | Strict CSP (`default-src 'none'`, `script-src 'self'`, `frame-ancestors 'none'`, `base-uri 'none'`, `object-src 'none'`), nosniff, no-referrer, Permissions-Policy, `X-Powered-By` removed. Config is validated at start-up; production refuses demo data, wildcard CORS and placeholder contact. | `app.js`, `config.js` |
| A06 Vulnerable components | Lockfile + `npm ci`; `npm audit` (0 known advisories at release); Dependabot weekly; SBOM generated in CI; self-hosted front-end libraries (three.js r128 under `public/vendor/`, MIT licence kept). | CI, `.github/dependabot.yml` |
| A07 Identification | Not applicable (no accounts). Client address is validated before rate limiting. | `middleware/common.js` |
| A08 Integrity | No third-party scripts at runtime (self-hosted). CI builds and tests the same artifact that is deployed. Only the Google Fonts stylesheet is external (CSP-allowed, with a system-font fallback). | `public/index.html` |
| A09 Logging | Structured JSON, request IDs, no query strings, recursive redaction of tokens/keys/subjects, no stack traces to clients. | `lib/logger.js` |
| A10 SSRF | See below. | `lib/ip.js`, `lib/http.js`, `lib/allowed-hosts.js` |

## SSRF and outbound requests
1. **Allow-list** of hostnames (`src/lib/allowed-hosts.js`). Anything else is refused *before* a socket is opened.
2. **https only**, no credentials in URLs, port 443 only, IP-literal hosts refused.
3. **Redirects** are never followed by the HTTP library. Each hop is re-validated; at most 3. One lookup service (`rdap.org`) is a redirector to registry servers, so it alone may follow redirects to other **public https hosts** (never IP literals).
4. **DNS pinning**: the connection uses a resolver that rejects any answer in a special-purpose range (loopback, private, link-local incl. cloud metadata `169.254.169.254`, shared 100.64/10, documentation, benchmark, multicast, reserved, IPv4-mapped/NAT64/6to4/Teredo IPv6, ULA, etc.) and connects to exactly the address it validated. A hostname that returns even one non-public address is refused.
5. **Budgets**: per-request timeout (connect, headers, total), per-call byte cap enforced while streaming (decoded bytes), global/per-host/heavy-download concurrency limits, bounded retries with jitter and a retry budget, per-provider circuit breaker.
6. **Content checks**: unexpected content types (e.g. an HTML captcha page where JSON is expected) are refused; malformed JSON is an `invalid_data` failure, never partial data.

## OSINT lookups
Passive third-party lookups only (DNS-over-HTTPS, RDAP, certificate transparency, IP geolocation, BGP, InternetDB, MAC vendor, GitHub public profile, CVE). **Nothing contacts the subject.** No scanning, exploitation, credential, breach-content or person-search features. Inputs are normalised and validated (domains incl. special-use TLD ban, IPv4/IPv6 public-only, ASN, CVE, MAC, GitHub username). Lookups are rate-limited (20/min, 150/h per client by default), never cached by browsers (`private, no-store`), and the subject is never written to logs. **Privacy note:** the lookup subject *is* sent to the third-party services named in the response (`source`).

## Secrets
No secret is in the repository. Credentials come from environment variables; `.env` is git-ignored and docker-ignored; `.env.example` is sanitised. `scripts/scan-secrets.js` (working tree + history) and gitleaks in CI guard against regressions. Start-up fails if a key is set in an unexpected form.

## Reporting a vulnerability
Create a private security advisory on the repository (or e-mail the address in your `USER_AGENT`). Please do not open public issues for undisclosed vulnerabilities. Target: acknowledge in 3 working days.

## Residual risks
See THREAT_MODEL.md. In short: rate limits are per instance; TLS and DDoS protection depend on the proxy/host; provider data can be wrong; Google Fonts and third-party camera images reveal visitor IPs to those parties.
