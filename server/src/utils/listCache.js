import { createHash } from 'node:crypto'

/**
 * A big list that is expensive to build (every tracked player), kept ready to hand out:
 * - one build at a time, shared by everyone waiting for it;
 * - a copy older than `ttl` is still served at once while the next one is built, unless it is older than `maxStale`;
 * - a row that changes is swapped in with `patch`, so a new or refreshed player is in the list without building it all again;
 * - `body()` turns the list into JSON (and its ETag) once, not once per request.
 */
export function listCache({ build, sort, ttl = 60_000, maxStale = 5 * 60_000, now = Date.now, onError = () => {} }) {
  let list = null
  let builtAt = 0
  let building = null
  let during = null // rows patched while a build is running: the build may have read them before they changed
  let ready = null // { json, etag } of `list`

  const merge = (rows, changed) => {
    const byId = new Map(rows.map((r) => [r.id, r]))
    for (const r of changed) byId.set(r.id, r)
    return [...byId.values()].sort(sort)
  }

  function rebuild() {
    if (building) return building
    during = new Map()
    building = build()
      .then((rows) => {
        list = during.size ? merge(rows, [...during.values()]) : rows
        builtAt = now()
        ready = null
        return list
      })
      .finally(() => {
        building = null
        during = null
      })
    return building
  }

  async function get() {
    const age = now() - builtAt
    if (list && age < ttl) return list
    if (list && age < maxStale) {
      rebuild().catch(onError)
      return list
    }
    return rebuild()
  }

  async function body() {
    await get()
    if (!ready) {
      const json = JSON.stringify(list)
      ready = { json, etag: `W/"${createHash('sha1').update(json).digest('base64url')}"` }
    }
    return ready
  }

  function patch(rows) {
    if (!rows.length) return
    if (during) for (const r of rows) during.set(r.id, r)
    if (list) {
      list = merge(list, rows)
      ready = null
    }
  }

  /** Takes rows out straight away (a player merged into another). A build already running may have read them; the next one will not. */
  function remove(ids) {
    const gone = new Set(ids)
    if (!gone.size) return
    if (during) for (const id of gone) during.delete(id)
    if (list) {
      list = list.filter((r) => !gone.has(r.id))
      ready = null
    }
  }

  /** True once there is (or is about to be) a list that a changed row would need to go into. */
  const inUse = () => Boolean(list || building)

  return { get, body, patch, remove, inUse }
}
