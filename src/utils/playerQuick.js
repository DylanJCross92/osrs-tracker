import { playersApi } from '@/api/players'

// The quick stats a hover card shows: one player's row of the list, fetched in small batches and kept for a few minutes so passing the mouse
// over the same names again costs nothing.
const TTL_MS = 3 * 60_000
const BATCH_MS = 40
const cache = new Map() // lowercase name -> { at, row }
const waiting = new Map() // lowercase name -> [resolve, ...]
let queue = []
let timer = 0

const key = (name) => String(name || '').trim().toLowerCase()

/** What is already known about a name: { row } (row null when there is no such player), or null when it has not been asked for. */
export function peekQuick(name) {
  const hit = cache.get(key(name))
  return hit && Date.now() - hit.at < TTL_MS ? { row: hit.row } : null
}

async function flush() {
  timer = 0
  const names = queue
  queue = []
  let rows = []
  let ok = true
  try {
    rows = (await playersApi.some(names)).players || []
  } catch {
    ok = false
  }
  for (const name of names) {
    // A name can have a Hardcore Worlds character too: the normal account is the one shown.
    const mine = rows.filter((r) => key(r.username) === name)
    const row = mine.find((r) => r.mode !== 'hardcore') || mine[0] || null
    if (ok) cache.set(name, { at: Date.now(), row })
    for (const resolve of waiting.get(name) || []) resolve(row)
    waiting.delete(name)
  }
}

/** The row for a name, or null when there is none (or it could not be had). */
export function loadQuick(name) {
  const k = key(name)
  const hit = peekQuick(k)
  if (hit) return Promise.resolve(hit.row)
  return new Promise((resolve) => {
    if (waiting.has(k)) return waiting.get(k).push(resolve)
    waiting.set(k, [resolve])
    queue.push(k)
    if (!timer) timer = window.setTimeout(flush, BATCH_MS)
    // The names are sent 20 at a time at most.
    if (queue.length >= 20) {
      clearTimeout(timer)
      flush()
    }
  })
}

export const _resetQuick = () => {
  cache.clear()
  waiting.clear()
  queue = []
  clearTimeout(timer)
  timer = 0
}
