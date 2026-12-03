// Small rules for the Wise Old Man history import (services/players.service.js), kept free of the database so they can be tested.

/**
 * The snapshots of one WOM page worth saving: only those before the player's own first snapshot (`beforeMs`) and not at a time already saved.
 * `seen` is the set of times (in ms) already saved or already taken from earlier pages; the ones returned are added to it.
 */
export function newRows(page, beforeMs, seen) {
  const out = []
  for (const snap of page) {
    const t = snap.capturedAt.getTime()
    if (t >= beforeMs || seen.has(t)) continue
    seen.add(t)
    out.push(snap)
  }
  return out
}

/** Runs jobs one after another, however many are asked for at once. A job that throws does not stop the ones behind it. */
export function serialQueue() {
  let tail = Promise.resolve()
  let waiting = 0
  return {
    add(job) {
      waiting++
      const run = tail.then(() => job()).finally(() => {
        waiting--
      })
      tail = run.catch(() => {})
      return run
    },
    get waiting() {
      return waiting
    },
  }
}
