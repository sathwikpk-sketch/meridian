# Operations

## Endpoints for operators
| Endpoint | Purpose | Notes |
|---|---|---|
| `/healthz` | **Liveness** | Always 200 while the process runs; never touches providers. Container health check uses it. |
| `/readyz` | **Readiness** | 200 serving, 503 while draining. Use for load balancers. Optional providers being down does **not** fail readiness. |
| `/api/providers` | **Provider health** | Per source: state, last success, age, enumerated failure code, circuit state, count. No upstream text. |
| `/metrics` | Prometheus text | Needs `Authorization: Bearer $METRICS_TOKEN`; 404 if no token configured. |

## Logs
One JSON object per line on stdout: `t, level, msg, requestId, method, route, status, durationMs`. Query strings, lookup subjects, tokens and keys are never logged. Use the `x-request-id` response header to find a request. Docker rotation (in `/etc/docker/daemon.json`): `{"log-driver":"json-file","log-opts":{"max-size":"20m","max-file":"5"}}`; Caddy rotates its own log (see `deploy/Caddyfile`). For centralised logs, ship stdout with your platform's agent.

## Metrics (names)
`meridian_http_requests_total{route,method,status}`, `meridian_http_request_seconds_*` (histogram), `meridian_upstream_requests_total{host,outcome}` (outcome `ok|timeout|too_large|bad_status|bad_content|invalid_data|blocked|network`), `meridian_upstream_seconds_*`, `meridian_cache_total{result}`, `meridian_cache_keys`, `meridian_cache_evictions_total`, `meridian_provider_loads_total{provider,outcome}`, `meridian_provider_load_seconds_*`, `meridian_provider_last_success_timestamp_seconds{provider}`, `meridian_provider_circuit_open{provider}`, `meridian_rate_limited_total{limiter}`, `meridian_load_shed_total`, `meridian_sse_clients`, `meridian_sse_dropped_total`, `meridian_inflight_requests`, `process_resident_memory_bytes`, `process_heap_used_bytes`.

## Alerts (Prometheus rules; thresholds are starting points, tune after a week of data)
```yaml
- alert: MeridianDown            # external probe on /readyz failing for 2 min
- alert: HighErrorRate           # sum(rate(meridian_http_requests_total{status=~"5.."}[5m])) / sum(rate(meridian_http_requests_total[5m])) > 0.05  for 10m
- alert: ProviderStale           # time() - meridian_provider_last_success_timestamp_seconds > 4 * <expected cadence>  for 10m
- alert: ProviderCircuitOpen     # meridian_provider_circuit_open == 1  for 15m
- alert: UpstreamTimeouts        # rate(meridian_upstream_requests_total{outcome="timeout"}[10m]) > 0.2
- alert: QuotaExhausted          # rate(meridian_upstream_requests_total{host="opensky-network.org",outcome="bad_status"}[15m]) > 0   (HTTP 429)
- alert: MemoryPressure          # process_resident_memory_bytes > 0.8 * container limit  for 10m
- alert: LoadShedding            # rate(meridian_load_shed_total[5m]) > 0  for 5m
```
Expected cadences: flights 60 s, quakes 120 s, news/fires/events/disasters 10–15 min, satellites elements 6 h (see `/api/providers`).

## Runbooks
**A source is UNAVAILABLE/STALE.** `/api/providers` → read `failureCode`. `blocked` = host/redirect/content rule rejected the response (provider changed domain or started redirecting): update `allowed-hosts.js` only after confirming the new host is legitimate. `bad_content` = provider now answers HTML (captcha/rate limit page) – back off. `bad_status` 429 = quota: set credentials (OpenSky/FIRMS) or wait; the circuit breaker already limits retries. Users keep seeing the last good data flagged STALE until expiry, then UNAVAILABLE.
**Memory high.** Check `meridian_cache_keys` (bounded), `meridian_sse_clients`, concurrent heavy downloads (`UPSTREAM_MAX_HEAVY`). Restart is safe (stateless).
**Rate-limit complaints.** Check `meridian_rate_limited_total{limiter}`; confirm `TRUST_PROXY` matches the real proxy count (wrong value = everyone shares one IP or IPs are spoofable).
**Suspected abuse.** Block at the proxy/WAF; lower `RATE_LIMIT_PER_MIN`, `OSINT_PER_MIN`, `SSE_MAX_PER_IP`.

## Incident response
1. Triage: is it data (provider) or service (process)? 2. Stabilise: roll back (DEPLOYMENT.md §7) or disable the offending layer by removing it from the registry and redeploying. 3. Preserve logs with request ids. 4. Rotate any credential that might be exposed (OpenSky, FIRMS, `METRICS_TOKEN`). 5. Write a short post-mortem: timeline, cause, fix, test added.

## Scaling
One instance is the supported topology. To run several you must first add a **shared store** for rate limits (e.g. `rate-limit-redis`) and accept that caches are per instance (more upstream calls). Not implemented; not needed at the measured load.
