/**
 * Something expensive that every visitor gets the same copy of (Discover, the home page):
 * - once there is a copy nobody waits for the next one: the old copy is handed out while the new one is built in the background;
 * - a request waits only when there is no copy yet, or the one there is is older than `maxStale`;
 * - `expire()` says the data has changed: the next request starts a rebuild, but no sooner than `minGap` after the last one, so a rush of
 *   profile refreshes cannot keep the server rebuilding without a pause;
 * - one build at a time, shared by everyone.
 * `get(build, { wait: true })` is for another background build that needs the newest copy: it waits for a rebuild whenever this one is out of date.
 */
export function keptCopy({ ttl, maxStale = 10 * 60_000, minGap = 0, now = Date.now, onError = () => {} }) {
  let value = null
  let builtAt = 0
  let expired = false
  let building = null
  let changes = 0

  function rebuild(build) {
    if (building) return building
    const seen = changes
    building = Promise.resolve()
      .then(build)
      .then((v) => {
        value = v
        builtAt = now()
        // A change that arrived while this was being built may not be in it.
        expired = seen !== changes
        return v
      })
      .finally(() => {
        building = null
      })
    // Handled here too, as often nobody is waiting for it; the old copy stays and the next request tries again.
    building.catch(onError)
    return building
  }

  async function get(build, { wait = false } = {}) {
    const age = now() - builtAt
    if (value !== null) {
      const current = expired ? !wait && age < minGap : age < ttl
      if (current) return value
    }
    const next = rebuild(build)
    return value !== null && age < maxStale && !wait ? value : next
  }

  function expire() {
    changes++
    expired = true
  }

  return { get, expire }
}
