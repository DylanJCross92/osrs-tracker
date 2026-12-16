import { pool } from '../db.js'
import { mergeTools, MAX_TIMERS } from '../utils/userData.js'
import { addToHistory, historyEntry } from '../utils/runeliteSync.js'
import { getLatestSnapshot, getPlayerByUsername, refreshPlayer } from './players.service.js'
import { invalidateDiscoverCache } from './discover.service.js'
import { invalidateHomeCache } from './home.service.js'
import { invalidateCampfires } from './campfires.service.js'
import { checkProofsFor } from './runeliteClaim.service.js'

/** The synced character an event belongs to, or null when this account has never synced it. */
async function characterFor(userId, accountKey) {
  const { rows } = await pool.query('SELECT id, display_name FROM runelite_characters WHERE user_id = $1 AND account_key = $2', [userId, accountKey])
  return rows[0] || null
}

/** Puts a line on top of a character's sync history. */
async function addLine(characterId, entry) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query('SELECT display_name, data, history, first_synced_at, changed_at FROM runelite_characters WHERE id = $1 FOR UPDATE', [characterId])
    const row = rows[0]
    if (row) {
      let history = row.history.length ? row.history : [historyEntry(null, row.display_name, row.data, (row.first_synced_at || row.changed_at).toISOString())]
      // A herb run plants the same thing several times in a few minutes: that is one line, at the time of the last patch.
      if (entry.timer && history[0]?.timer === entry.timer && Date.parse(entry.at) - Date.parse(history[0].at) < 30 * 60_000) history = history.slice(1)
      await client.query('UPDATE runelite_characters SET history = $2::jsonb WHERE id = $1', [characterId, JSON.stringify(addToHistory(history, entry))])
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/** The account's Quick tools timers with this one running from `now`, or null when all the slots hold timers that are still going. */
export function withTimer(tools, timer, now = Date.now()) {
  let others = (tools?.timers || []).filter((t) => t.id !== timer.id)
  // Finished timers make room, oldest first; running ones are never pushed out.
  while (others.length >= MAX_TIMERS) {
    const done = others.filter((t) => Date.parse(t.endsAt) <= now).sort((a, b) => Date.parse(a.endsAt) - Date.parse(b.endsAt))[0]
    if (!done) return null
    others = others.filter((t) => t.id !== done.id)
  }
  const started = { id: timer.id, label: timer.label, startedAt: new Date(now).toISOString(), endsAt: new Date(now + timer.seconds * 1000).toISOString() }
  const gone = Object.fromEntries(Object.entries(tools?.gone || {}).filter(([id]) => id !== timer.id))
  return mergeTools({ ...(tools || {}), timers: others, gone }, { timers: [started] }, { now })
}

/** A crop was planted or a bird house filled: the matching timer starts in the account's Quick tools. Returns false when nothing was started. */
export async function startPluginTimer(userId, accountKey, timer) {
  const character = await characterFor(userId, accountKey)
  if (!character) return false
  const client = await pool.connect()
  let started = false
  try {
    await client.query('BEGIN')
    const { rows } = await client.query("SELECT data->'tools' AS tools FROM users WHERE id = $1 FOR UPDATE", [userId])
    const value = withTimer(rows[0]?.tools?.value, timer)
    if (value) {
      // The time the settings last changed is left alone, so a device's own pins and tool order still count as newer than this.
      const tools = { value, updatedAt: rows[0]?.tools?.updatedAt || new Date(0).toISOString() }
      await client.query("UPDATE users SET data = data || jsonb_build_object('tools', $2::jsonb) WHERE id = $1", [userId, JSON.stringify(tools)])
      started = true
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
  if (started) await addLine(character.id, { at: new Date().toISOString(), timer: timer.label })
  return started
}

// The hiscores take anything from a few seconds to a few minutes to show a logout, so we look a few times and stop as soon as they have moved.
export const LOGOUT_CHECKS_MS = [20_000, 75_000, 180_000, 420_000]
const watching = new Map()

function stopWatching(playerId) {
  for (const t of watching.get(playerId) || []) clearTimeout(t)
  watching.delete(playerId)
}

function watchHiscores(player, characterId) {
  stopWatching(player.id)
  let before = null
  const started = getLatestSnapshot(player.id).then((s) => (before = s)).catch(() => {})
  const timers = LOGOUT_CHECKS_MS.map((delay, i) =>
    setTimeout(async () => {
      try {
        await started
        const result = await refreshPlayer(player.id)
        if (result?.saved) {
          stopWatching(player.id)
          invalidateDiscoverCache({ insights: false })
          invalidateHomeCache()
          invalidateCampfires()
          const after = await getLatestSnapshot(player.id)
          const gained = before && after ? after.overallXp - before.overallXp : 0
          await addLine(characterId, { at: new Date().toISOString(), xp: gained > 0 ? gained : 0 })
        } else if (i === LOGOUT_CHECKS_MS.length - 1) stopWatching(player.id)
      } catch (err) {
        console.error('[runelite] stats check after a logout failed:', err.message)
      }
    }, delay).unref(),
  )
  watching.set(player.id, timers)
}

// Every logout we act on costs hiscores requests, so one account only gets so many an hour (plenty for hopping worlds).
export const LOGOUT_WATCHES_PER_HOUR = 40
const recentWatches = new Map()
function mayWatch(userId, now = Date.now()) {
  const times = (recentWatches.get(userId) || []).filter((t) => now - t < 3_600_000)
  if (times.length >= LOGOUT_WATCHES_PER_HOUR) return false
  times.push(now)
  recentWatches.set(userId, times)
  if (recentWatches.size > 5000) for (const [id, list] of recentWatches) if (now - list[list.length - 1] >= 3_600_000) recentWatches.delete(id)
  return true
}

/** The player logged out or hopped: fetch their hiscores over the next few minutes instead of waiting for the hourly check. */
export async function noteLogout(userId, accountKey) {
  // A claim can be waiting on this logout, whether or not the character has ever synced.
  checkProofsFor(userId, accountKey)
  const character = await characterFor(userId, accountKey)
  if (!character) return false
  // The name is the one already on record for this character, never one sent with the event.
  const player = await getPlayerByUsername(character.display_name)
  if (!player || !mayWatch(userId)) return false
  watchHiscores(player, character.id)
  return true
}
