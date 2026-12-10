/**
 * A value per key, worked out by `make(...args)` and kept for `ttl` milliseconds. Returns (key, ...args) => value. A failure is not kept, and the map is
 * cleared if it ever grows past `max` keys.
 */
export function keptMap(ttl, make, { max = 5000, now = Date.now } = {}) {
  const kept = new Map()
  return async (key, ...args) => {
    const hit = kept.get(key)
    if (hit && now() - hit.at < ttl) return hit.value
    const value = await make(...args)
    if (kept.size >= max) kept.clear()
    kept.set(key, { at: now(), value })
    return value
  }
}
