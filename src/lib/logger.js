/** Structured JSON logs with automatic redaction. Query strings and lookup subjects are never logged. */
const quiet = () => process.env.LOG_LEVEL === 'silent';
const SENSITIVE_KEY = /^(authorization|cookie|set-cookie|token|access_token|api[-_]?key|apikey|key|secret|password|passwd|client_secret|q|query|email|x-api-key)$/i;
const SENSITIVE_VALUE = [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, /([?&](?:api[-_]?key|apikey|key|token|access_token|client_secret|secret|password)=)[^&\s]+/gi];
export function redact(v, depth = 0) {
  if (v == null) return v;
  if (typeof v === 'string') { let s = v; for (const re of SENSITIVE_VALUE) s = s.replace(re, (m, p1) => (p1 ? `${p1}[redacted]` : 'Bearer [redacted]')); return s.length > 500 ? `${s.slice(0, 500)}…` : s; }
  if (typeof v !== 'object') return v;
  if (depth > 3) return '[truncated]';
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => redact(x, depth + 1));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SENSITIVE_KEY.test(k) ? '[redacted]' : redact(x, depth + 1)]));
}
export function log(level, msg, extra = {}) {
  if (quiet()) return;
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...redact(extra) });
  (level === 'error' || level === 'warn' ? console.error : console.log)(line);
}
