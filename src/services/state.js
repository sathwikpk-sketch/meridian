/** The five honest data states shown to users. */
export const STATES = ['LIVE', 'STALE', 'PARTIAL', 'DEMO', 'UNAVAILABLE'];
export function isPartial(meta) {
  if (!meta) return false;
  if (meta.partial === true) return true;
  for (const grp of [meta.sources, meta.groups]) for (const v of Object.values(grp || {})) if (typeof v === 'string' && v.startsWith('error')) return true;
  return false;
}
/** State of a layer for a request that just obtained data. */
export function dataState({ mock, stale, meta }) { return mock ? 'DEMO' : stale ? 'STALE' : isPartial(meta) ? 'PARTIAL' : 'LIVE'; }
/** State of a provider from its health record only (no request involved). */
export function providerState({ mock, health, entry, expectedUpdateSec = 600, now }) {
  if (mock) return 'DEMO';
  if (!health || (!health.lastSuccess && !health.lastFailure)) return 'UNKNOWN';
  if (!health.lastSuccess) return 'UNAVAILABLE';
  const age = (now - Date.parse(health.lastSuccess)) / 1000;
  if (health.consecutiveFailures > 0 || age > expectedUpdateSec * 4) return age > expectedUpdateSec * 40 ? 'UNAVAILABLE' : 'STALE';
  return isPartial(entry?.value?.meta) ? 'PARTIAL' : 'LIVE';
}
