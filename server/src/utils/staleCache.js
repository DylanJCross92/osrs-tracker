/**
 * One value that is expensive to work out, kept ready to hand out:
 * - only one build runs at a time, and everyone waiting for it shares it;
 * - a copy older than `ttl` is still handed out at once while the next one is built in the background, unless it is older than `maxStale`
 *   (then the caller waits for a new one);
 * - a build that fails leaves the old copy in place.
 */
export function staleCache({ build, ttl, maxStale = Infinity, now = Date.now, onError = () => {} }) {
  let value
  let has = false
  let builtAt = 0
  let building = null

  function rebuild() {
    if (!building) {
      building = build()
        .then((v) => {
          value = v
          has = true
          builtAt = now()
          return v
        })
        .finally(() => {
          building = null
        })
    }
    return building
  }

  return async function get() {
    const age = now() - builtAt
    if (has && age < ttl) return value
    if (has && age < maxStale) {
      rebuild().catch(onError)
      return value
    }
    return rebuild()
  }
}
