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

/**
 * Runs `fn` while holding a database lock on (space, id), so that of all the servers sharing the database only one does it at a time. Returns
 * false, without running it, when another one holds the lock. The lock lives on a connection of its own and goes with it if the server stops.
 */
export async function withAdvisoryLock(pool, space, id, fn) {
  const client = await pool.connect()
  let broken = null
  // A connection that drops while the work runs reports it here; without a listener that would stop the whole server.
  const onError = (err) => (broken = err)
  client.on('error', onError)
  try {
    const { rows } = await client.query('SELECT pg_try_advisory_lock($1, $2) AS ok', [space, id])
    if (!rows[0].ok) return false
    try {
      await fn()
    } finally {
      // A connection that cannot give the lock back is thrown away, which frees it.
      await client.query('SELECT pg_advisory_unlock($1, $2)', [space, id]).catch(onError)
    }
    return true
  } finally {
    client.removeListener('error', onError)
    client.release(broken || undefined)
  }
}
