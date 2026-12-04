// Boss, clue and minigame leaderboards, from each player's newest activity scores. Read at most every few minutes and shared (utils/keptCopy.js).
import { pool } from '../db.js'
import { keptCopy } from '../utils/keptCopy.js'

const scores = keptCopy({ ttl: 5 * 60_000, maxStale: 60 * 60_000, onError: (err) => console.error(`[leaderboard] could not read the activity scores: ${err.message}`) })

/** [{ player_id, activities }] as a Map of activity name -> { playerId: score }. */
export function byActivity(rows) {
  const out = new Map()
  for (const row of rows) {
    for (const [name, entry] of Object.entries(row.activities || {})) {
      const score = Number(entry?.[0])
      if (!(score > 0)) continue
      if (!out.has(name)) out.set(name, {})
      out.get(name)[row.player_id] = score
    }
  }
  return out
}

async function read() {
  const { rows } = await pool.query('SELECT DISTINCT ON (player_id) player_id, activities FROM activity_snapshots ORDER BY player_id, captured_at DESC')
  return byActivity(rows)
}

/** Every activity anyone has a score in: { activities: [{ name, players }] }. */
export async function listActivityBoards() {
  const all = await scores.get(read)
  return { activities: [...all].map(([name, byPlayer]) => ({ name, players: Object.keys(byPlayer).length })) }
}

/** One activity: { name, players: { id: score } }. An unknown name simply has nobody. */
export async function getActivityBoard(name) {
  const all = await scores.get(read)
  return { name, players: all.get(name) || {} }
}
