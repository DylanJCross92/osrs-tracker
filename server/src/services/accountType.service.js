// Finds out which characters are ironmen, from the official ironman hiscores. Done apart from the hourly sweep and gently: most players cost one
// request, ever so rarely repeated, since a regular account cannot become an ironman. See utils/accountKind.js for how the tables are read.
import { pool } from '../db.js'
import { fetchTableXp, HiscoresUnavailableError } from './osrsHiscores.service.js'
import { detectAccountType } from '../utils/accountKind.js'
import { invalidateDiscoverCache } from './discover.service.js'

const IRON_RECHECK_DAYS = 7 // an ironman can lose the status
const REGULAR_RECHECK_DAYS = 90 // only a name that changed hands would change
const GAP_MS = 1000
const MAX_OUTAGES = 2

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Reads one player's account type and saves it. Returns { type, changed }. Throws when the hiscores cannot be reached, so it is tried again. */
export async function checkAccountType(player, { gap = GAP_MS, refresh = true } = {}) {
  const tables = { ironman: await fetchTableXp(player.username, 'ironman') }
  if (tables.ironman !== null) {
    for (const table of ['main', 'hardcore', 'ultimate']) {
      await pause(gap)
      tables[table] = await fetchTableXp(player.username, table)
    }
  }
  const type = detectAccountType(tables)
  const { rows } = await pool.query(
    `UPDATE players p SET account_type = $2, account_type_checked_at = now()
     FROM (SELECT id, account_type AS was FROM players WHERE id = $1) old
     WHERE p.id = old.id RETURNING old.was`,
    [player.id, type],
  )
  const changed = rows.length > 0 && (rows[0].was || 'regular') !== type
  // The ranks on the profile were read from the other table: read them again from the right one now rather than at the next sync.
  if (changed && refresh) await refreshRanks(player).catch((err) => console.error(`[account-type] ranks of "${player.username}" were not refreshed: ${err.message}`))
  return { type, changed }
}

async function refreshRanks(player) {
  const { fetchPlayerHiscores } = await import('./playerHiscores.service.js')
  const { recordSnapshot } = await import('./players.service.js')
  await recordSnapshot(player.id, await fetchPlayerHiscores({ id: player.id, username: player.username, mode: 'main' }))
}

/** Who is due a look: never looked at first (the recently active ahead), then ironmen after a week and everyone else after three months. */
export async function selectAccountTypeDue(limit) {
  const { rows } = await pool.query(
    `SELECT id, username FROM players
     WHERE mode = 'main'
       AND (account_type_checked_at IS NULL
            OR (account_type <> 'regular' AND account_type_checked_at < now() - ($2::int * interval '1 day'))
            -- an owner who says ironman while the hiscores read regular (the tables were out of step, or the status is new) is looked at again each day
            OR (account_type = 'regular' AND account_type_checked_at < now() - interval '1 day'
                AND EXISTS (SELECT 1 FROM profile_pages pp WHERE pp.player_id = players.id AND pp.iron_kind IS NOT NULL))
            OR account_type_checked_at < now() - ($3::int * interval '1 day'))
     ORDER BY account_type_checked_at ASC NULLS FIRST, last_xp_gain_at DESC NULLS LAST, id DESC
     LIMIT $1`,
    [limit, IRON_RECHECK_DAYS, REGULAR_RECHECK_DAYS],
  )
  return rows
}

let running = false

/** Looks at up to `limit` players, one at a time, and stops early if the hiscores are not answering. */
export async function sweepAccountTypes({ limit = 150, gap = GAP_MS } = {}) {
  if (running) return { skipped: true }
  running = true
  const summary = { checked: 0, ironmen: 0, changed: 0, failed: 0 }
  try {
    let outages = 0
    for (const player of await selectAccountTypeDue(limit)) {
      try {
        const { type, changed } = await checkAccountType(player, { gap })
        summary.checked++
        if (type !== 'regular') summary.ironmen++
        if (changed) summary.changed++
        outages = 0
      } catch (err) {
        summary.failed++
        console.error(`[account-type] "${player.username}": ${err.message}`)
        if (err instanceof HiscoresUnavailableError && ++outages >= MAX_OUTAGES) break
      }
      await pause(gap)
    }
    if (summary.changed) invalidateDiscoverCache({ insights: false })
    if (summary.checked || summary.failed) console.log(`[account-type] checked ${summary.checked}: ${summary.ironmen} ironmen, ${summary.failed} failed`)
    return summary
  } finally {
    running = false
  }
}

/** For a player who was just added, so an ironman is on the ironman boards straight away. Never gets in the way of adding them. */
export async function checkAccountTypeSoon(playerId) {
  if (process.env.ACCOUNT_TYPE_CHECK === 'off') return
  try {
    const { rows } = await pool.query("SELECT id, username FROM players WHERE id = $1 AND mode = 'main' AND account_type_checked_at IS NULL", [playerId])
    if (rows[0] && (await checkAccountType(rows[0])).changed) invalidateDiscoverCache({ insights: false })
  } catch (err) {
    console.error(`[account-type] could not check new player ${playerId}: ${err.message}`)
  }
}
