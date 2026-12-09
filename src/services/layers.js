import { TTLCache } from '../lib/cache.js';
import { AppError } from '../lib/errors.js';

/** The one place that knows how to get a layer: registry lookup + cache + health. */
export function createLayerService({ registry, cache = new TTLCache() }) {
  const need = (id) => {
    const p = registry.get(id);
    if (!p) throw new AppError(404, 'unknown_layer', `Unknown layer "${id}". See /api/layers for the list.`);
    return p;
  };
  return {
    registry,
    cache,
    get(id) {
      const p = need(id);
      return cache.get(id, { ttlMs: p.ttlSec * 1000, staleMs: p.staleSec * 1000, load: () => p.load() });
    },
    peek: (id) => cache.peek(id),
    countOf(id, value) {
      return id === 'satellites' ? value.elements.length : value.items.length;
    },
  };
}
