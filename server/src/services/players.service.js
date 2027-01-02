import { pool } from '../db.js'
import { fetchHiscores, cleanMode, PlayerNotFoundError } from './osrsHiscores.service.js'
import { fetchPlayerHiscores } from './playerHiscores.service.js'
import { detectLifeChange } from '../utils/hardcore.js'
import { startNewLife, markHardcoreJoined } from './hardcore.service.js'
import { streamWomHistory, womHistoryConcurrency } from './wiseOldMan.service.js'
import { queueMilestonesSafe } from './clanEvents.service.js'
import { newRows, serialQueue, withAdvisoryLock } from '../utils/womImport.js'
import { listCache } from '../utils/listCache.js'
import { syncMilestonesSafe } from './milestones.service.js'
import { checkRecordsSafe } from './recordsNotify.service.js'
import { recordActivitiesSafe } from './activities.service.js'
import { currentNameFor, currentNamesFor } from './playerAliases.service.js'
import { accountTypeOf, buildFromStats, isFreeToPlay } from '../utils/accountKind.js'
import { isOffHiscores } from '../utils/hiscoresMiss.js'
import { clearNameMissing } from './nameChangeNotice.service.js'

// Local timezone used to decide where a calendar day starts for "today's" gains.
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'America/New_York'

// 'h24' is the last 24 hours as a rolling window (Discover's top gainer), 'day' is the 6 AM to 6 AM game day.
const GAIN_PERIODS = ['day', 'week', 'month', 'h24']

// Total xp gained since the given period's baseline snapshot, plus whichever
// single skill gained the most of it, null if there's nothing to compare
// against yet (a brand-new player with only one snapshot).
function computeGain(row, period) {
  const capturedAt = row.captured_at
  const baselineCapturedAt = row[`baseline_captured_at_${period}`]
  if (!capturedAt || !baselineCapturedAt || capturedAt.getTime() === baselineCapturedAt.getTime()) {
    return null
  }

  const xp = Number(row.overall_xp) - Number(row[`baseline_overall_xp_${period}`])
  const baselineSkills = row[`baseline_skills_${period}`]
  let topSkill = null
  let topSkillXp = 0
  const gainedBySkill = []
  for (const [name, skill] of Object.entries(row.skills || {})) {
    const prevXp = baselineSkills?.[name]?.xp ?? skill.xp
    const gained = skill.xp - prevXp
    if (gained > 0) gainedBySkill.push({ skill: name, xp: gained })
    if (gained > topSkillXp) {
      topSkillXp = gained
      topSkill = name
    }
  }
  // The two skills that gained the most, for cards that show more than the single top skill.
  const topSkills = gainedBySkill.sort((a, b) => b.xp - a.xp).slice(0, 2)
  return { xp, topSkill, topSkillXp, topSkills }
}

// xp gained per skill since a period's baseline (only skills that gained),
// used by Discover's per-skill leaderboards.
function computeSkillGains(row, period) {
  const capturedAt = row.captured_at
  const baselineCapturedAt = row[`baseline_captured_at_${period}`]
  if (!capturedAt || !baselineCapturedAt || capturedAt.getTime() === baselineCapturedAt.getTime()) return {}
  const baseline = row[`baseline_skills_${period}`] || {}
  const out = {}
  for (const [name, skill] of Object.entries(row.skills || {})) {
    const gained = skill.xp - (baseline[name]?.xp ?? skill.xp)
    if (gained > 0) out[name] = gained
  }
  return out
}

function mapPlayerRow(row, { skillGains = false } = {}) {
  const gains = {}
  for (const period of GAIN_PERIODS) gains[period] = computeGain(row, period)
  const perSkill = {}
  if (skillGains) for (const period of GAIN_PERIODS) perSkill[period] = computeSkillGains(row, period)

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    // 'main', or 'hardcore' for a Hardcore Worlds character (its own row, see schema.sql); hardcoreStatus is 'active' or 'left' for those.
    mode: row.mode || 'main',
    hardcoreStatus: row.hardcore_status || null,
    badge: row.badge || null,
    // Which leaderboards the character belongs on (see utils/accountKind.js). Hardcore Worlds characters are all regular accounts.
    accountType: row.mode === 'hardcore' ? 'regular' : accountTypeOf(row.account_type, row.iron_kind),
    build: buildFromStats(row.skills, row.overall_level, row.declared_build),
    freeToPlay: isFreeToPlay(row.skills, row.overall_level),
    // True when a verified owner has claimed this profile (see claims.service.js). Never says by whom.
    claimed: Boolean(row.claimed),
    // Version (a timestamp) of the owner's uploaded picture, or null when the generated one is used.
    avatarV: row.avatar_v ? Number(row.avatar_v) : null,
    createdAt: row.created_at,
    lastCheckedAt: row.last_checked_at,
    // Not found on the hiscores for several days in a row (most likely a name change): { days, since }, or null. See utils/hiscoresMiss.js.
    offHiscores: row.mode !== 'hardcore' && isOffHiscores(row.not_found_days) ? { days: row.not_found_days, since: row.not_found_since } : null,
    latest: row.captured_at
      ? {
          capturedAt: row.captured_at,
          overallXp: Number(row.overall_xp),
          overallLevel: row.overall_level,
          overallRank: row.overall_rank,
          skills: row.skills,
          life: row.life ?? 1,
        }
      : null,
    gains,
    ...(skillGains ? { skillGains: perSkill } : {}),
    womImportStatus: row.wom_import_status,
    womImportedCount: row.wom_imported_count,
  }
}

function mapSnapshotRow(row) {
  return {
    capturedAt: row.captured_at,
    overallXp: Number(row.overall_xp),
    overallLevel: row.overall_level,
    overallRank: row.overall_rank,
    skills: row.skills,
    life: row.life ?? 1,
    // When the player was last seen before this snapshot, if tracking had a gap (see schema.sql); null otherwise.
    gapFrom: row.gap_from || null,
  }
}

// A period's baseline is the player's state at the window's start: the latest
// snapshot taken before it (snapshots are only saved when XP changes, so the
// newest one before the cutoff is still the current state at that moment), or
// the very first snapshot ever if the player wasn't tracked yet,
// "day" runs from 6:00 AM to 6:00 AM in the app timezone, not a
// rolling 24h window; "h24" is a plain rolling window. "week" and "month" are the last 7 and the last 30 game days (the current game day and
// the days before it, so they start at a 6 AM edge), the same windows as the profile's This week and 30 days, so every number agrees.
export const BASELINE_CUTOFF_SQL = {
  day: `(date_trunc('day', (now() AT TIME ZONE $1) - interval '6 hours') + interval '6 hours') AT TIME ZONE $1`,
  h24: `now() - interval '24 hours'`,
  week: `(date_trunc('day', (now() AT TIME ZONE $1) - interval '6 hours') - interval '6 days' + interval '6 hours') AT TIME ZONE $1`,
  month: `(date_trunc('day', (now() AT TIME ZONE $1) - interval '6 hours') - interval '29 days' + interval '6 hours') AT TIME ZONE $1`,
}

// Snapshots dated before the player was added are sparse Wise Old Man imports
// (months apart), never a valid "start of window" state, so baselines only
// use snapshots TickGains tracked itself.
const TRACKED_SQL = `captured_at >= (SELECT created_at - interval '1 minute' FROM players WHERE id = %ID%)`

// Not checked for this long means it could not be tracked (the checks come about daily at the slowest, see jobs/sync.js), so what was gained meanwhile
// is not counted on any day.
export const GAP_AFTER_MS = 36 * 3_600_000

/**
 * A condition for a baseline's `captured_at`: not before the newest snapshot inside the window (after `cutoff`, and not after `upTo` when given) that came
 * back from a gap in tracking (see schema.sql, snapshots.gap_from). What a player gained while they could not be tracked is not gained in the window, so
 * the window is measured from the moment they were back. `id` is the SQL for the player's id.
 */
export function gapFloorSql(cutoff, id = 'p.id', upTo = null) {
  return `captured_at >= COALESCE((SELECT max(g.captured_at) FROM snapshots g WHERE g.player_id = ${id} AND g.gap_from IS NOT NULL AND g.captured_at > ${cutoff}${upTo ? ` AND g.captured_at <= ${upTo}` : ''}), '-infinity'::timestamptz)`
}

export function baselineJoinSql(period) {
  return baselineBeforeSql(period, BASELINE_CUTOFF_SQL[period])
}

/** The same join for a window that starts at `cutoff` (SQL): the campfires use it for a day that has finished. Joined as `b_<period>`. */
export function baselineBeforeSql(period, cutoff) {
  const tracked = TRACKED_SQL.replace('%ID%', 'p.id')
  const floor = gapFloorSql(cutoff, 'p.id', 's.captured_at')
  return `
    LEFT JOIN LATERAL (
      (
        SELECT captured_at, overall_xp, skills
        FROM snapshots
        WHERE player_id = p.id AND life = s.life AND ${tracked} AND captured_at < ${cutoff} AND ${floor}
        ORDER BY captured_at DESC
        LIMIT 1
      )
      UNION ALL
      (
        SELECT captured_at, overall_xp, skills
        FROM snapshots
        WHERE player_id = p.id AND life = s.life AND ${tracked} AND ${floor}
        ORDER BY captured_at ASC
        LIMIT 1
      )
      LIMIT 1
    ) b_${period} ON true
  `
}

/**
 * Every tracked player with their latest stats and gains. `mode` picks which characters ('main' by default, so Hardcore Worlds characters never turn up in
 * the normal lists); a list of `ids` is returned whatever their mode.
 */
export async function listPlayers({ skillGains = false, ids = null, mode = 'main' } = {}) {
  const baselineColumns = GAIN_PERIODS.map(
    (period) =>
      `b_${period}.captured_at AS baseline_captured_at_${period}, ` +
      `b_${period}.overall_xp AS baseline_overall_xp_${period}, ` +
      `b_${period}.skills AS baseline_skills_${period}`,
  ).join(',\n           ')

  const result = await pool.query(
    `
    SELECT p.id, p.username, p.display_name, p.badge, p.created_at, p.last_checked_at, p.not_found_days, p.not_found_since, p.mode, p.hardcore_status, p.account_type,
           (SELECT pp.iron_kind FROM profile_pages pp WHERE pp.player_id = p.id) AS iron_kind,
           (SELECT pp.build FROM profile_pages pp WHERE pp.player_id = p.id) AS declared_build,
           EXISTS (SELECT 1 FROM profile_claims pc JOIN players cp ON cp.id = pc.player_id WHERE cp.username = p.username AND pc.status = 'verified') AS claimed,
           (SELECT extract(epoch from pp.avatar_updated_at)::bigint FROM profile_pages pp WHERE pp.player_id = p.id AND pp.avatar IS NOT NULL) AS avatar_v,
           p.wom_import_status, p.wom_imported_count,
           s.captured_at, s.overall_xp, s.overall_level, s.overall_rank, s.skills, s.life,
           ${baselineColumns}
    FROM players p
    LEFT JOIN LATERAL (
      SELECT captured_at, overall_xp, overall_level, overall_rank, skills, life
      FROM snapshots
      WHERE player_id = p.id
      ORDER BY captured_at DESC
      LIMIT 1
    ) s ON true
    ${GAIN_PERIODS.map(baselineJoinSql).join('\n')}
    ${ids ? 'WHERE p.id = ANY($2::int[])' : 'WHERE p.mode = $2'}
    ORDER BY p.display_name ASC
  `,
    ids ? [APP_TIMEZONE, ids] : [APP_TIMEZONE, cleanMode(mode)],
  )
  return result.rows.map((row) => mapPlayerRow(row, { skillGains })).sort(byDayGain)
}

// Most xp gained today first; players with no gain (or no data to
// compare yet) sink to the bottom, alphabetically among themselves.
function byDayGain(a, b) {
  const gainA = a.gains.day?.xp ?? -Infinity
  const gainB = b.gains.day?.xp ?? -Infinity
  if (gainB !== gainA) return gainB - gainA
  return a.displayName.localeCompare(b.displayName)
}

// --- The list kept ready ---------------------------------------------------------------------------------------------------------------
// Building the whole list reads several snapshots of every player and is the heaviest request there is, so it is built at most about once a
// minute and shared (see utils/listCache.js). A player who is added, refreshed or finishes importing is swapped into it straight away.
const keepList = (mode) => listCache({ build: () => listPlayers({ mode }), sort: byDayGain, onError: (err) => console.error(`[players] could not rebuild the ${mode} list: ${err.message}`) })
const lists = { main: keepList('main'), hardcore: keepList('hardcore') }

/** Takes players that no longer exist out of the kept lists. `rows` is [{ id, mode }]. */
export function dropFromList(rows) {
  for (const mode of ['main', 'hardcore']) lists[mode].remove(rows.filter((r) => cleanMode(r.mode) === mode).map((r) => r.id))
}

/** The whole list (up to about a minute old, except for players changed since). */
export const getPlayerList = (mode = 'main') => lists[cleanMode(mode)].get()

/** The same, already turned into JSON with its ETag: { json, etag }. */
export const getPlayerListBody = (mode = 'main') => lists[cleanMode(mode)].body()

/** One player read fresh, as a row of the list, and put into the kept list. null when there is no such player. */
export async function getPlayerRow(id) {
  const [row] = await listPlayers({ ids: [Number(id)] })
  if (row) lists[cleanMode(row.mode)].patch([row])
  return row ?? null
}

/**
 * One name read fresh, as rows of the list: { player, hardcore }, its normal and its Hardcore Worlds character (null for one it does not have).
 * A page about one player asks for this instead of the whole list.
 */
export async function getNamedPlayers(name) {
  let { rows } = await pool.query('SELECT id FROM players WHERE lower(username) = lower($1)', [name])
  // A name the profile used to have: the profile is returned with `renamedTo`, so the page can move to the new name.
  let renamedTo = null
  if (!rows.length) {
    renamedTo = await currentNameFor(name)
    if (renamedTo) rows = (await pool.query('SELECT id FROM players WHERE lower(username) = lower($1)', [renamedTo])).rows
  }
  const found = rows.length ? await listPlayers({ ids: rows.map((r) => r.id) }) : []
  const out = { player: found.find((p) => p.mode !== 'hardcore') ?? null, hardcore: found.find((p) => p.mode === 'hardcore') ?? null }
  return renamedTo && found.length ? { ...out, renamedTo } : out
}

/** Several names read at once, as rows of the list (both characters of each): what recent searches and saved plans need. */
export async function getPlayersNamed(names) {
  const wanted = names.map((n) => String(n).toLowerCase())
  if (!wanted.length) return { players: [], renamed: {} }
  const { rows } = await pool.query('SELECT id, lower(username) AS u FROM players WHERE lower(username) = ANY($1::text[]) OR lower(display_name) = ANY($1::text[])', [wanted])
  // Names that are now someone's old name are answered with the renamed profile; `renamed` says { oldName: newName } so saved names can follow.
  const known = new Set(rows.map((r) => r.u))
  const renamed = await currentNamesFor(wanted.filter((n) => !known.has(n)))
  const extra = Object.values(renamed).length ? (await pool.query('SELECT id FROM players WHERE lower(username) = ANY($1::text[])', [Object.values(renamed).map((n) => n.toLowerCase())])).rows : []
  const ids = [...new Set([...rows, ...extra].map((r) => r.id))]
  return { players: ids.length ? await listPlayers({ ids }) : [], renamed }
}

/** The biggest gainers of the last 7 game days, as rows of the list: what an empty Compare box suggests. */
export async function getTopWeekGainers(limit = 12) {
  const list = await getPlayerList('main')
  return list
    .filter((p) => p.gains.week?.xp > 0)
    .sort((a, b) => b.gains.week.xp - a.gains.week.xp)
    .slice(0, limit)
}

/** After a change to a player: brings their row in the kept list up to date. A failure is only logged; the next rebuild picks the change up. */
export async function updatePlayerInList(id) {
  if (!lists.main.inUse() && !lists.hardcore.inUse()) return
  try {
    await getPlayerRow(id)
  } catch (err) {
    console.error(`[players] could not update player ${id} in the list: ${err.message}`)
  }
}

/** Where the Wise Old Man import of each of these players stands, for a page waiting on it: [{ id, womImportStatus, womImportedCount }]. */
export async function getImportStatuses(ids) {
  if (!ids.length) return []
  const { rows } = await pool.query('SELECT id, wom_import_status, wom_imported_count FROM players WHERE id = ANY($1::int[])', [ids])
  return rows.map((r) => ({ id: r.id, womImportStatus: r.wom_import_status, womImportedCount: r.wom_imported_count }))
}

export async function getPlayer(id) {
  // A request can carry anything as the id ("null", a huge number); only a real row number is looked up.
  if (!/^\d{1,9}$/.test(String(id))) return null
  const result = await pool.query('SELECT id, username, display_name, created_at, mode, hardcore_status, wom_import_status FROM players WHERE id = $1', [id])
  return result.rows[0] ? mapPlayerBase(result.rows[0]) : null
}

const mapPlayerBase = (row) => ({
  id: row.id,
  username: row.username,
  displayName: row.display_name,
  createdAt: row.created_at,
  mode: row.mode || 'main',
  hardcoreStatus: row.hardcore_status || null,
  womImportStatus: row.wom_import_status || 'none',
})

/**
 * A player by RSN. By default (`mode` 'main') the name's normal character, or its Hardcore Worlds character when that is the only one tracked, so
 * everything that works by name (profile pages, follows, claims, goals) also works for a name that only exists on Hardcore Worlds. `mode` 'hardcore' asks
 * for the Hardcore Worlds character specifically.
 */
export async function getPlayerByUsername(username, mode = 'main') {
  const found = await playerByExactUsername(username, mode)
  if (found) return found
  // Not a current name: the profile that used to be called this, under its new name (the page then redirects to it).
  const now = await currentNameFor(username)
  return now ? playerByExactUsername(now, mode) : null
}

async function playerByExactUsername(username, mode) {
  const result =
    cleanMode(mode) === 'hardcore'
      ? await pool.query(
          "SELECT id, username, display_name, created_at, mode, hardcore_status, wom_import_status FROM players WHERE lower(username) = lower($1) AND mode = 'hardcore'",
          [username],
        )
      : await pool.query(
          "SELECT id, username, display_name, created_at, mode, hardcore_status, wom_import_status FROM players WHERE lower(username) = lower($1) ORDER BY (mode = 'main') DESC LIMIT 1",
          [username],
        )
  return result.rows[0] ? mapPlayerBase(result.rows[0]) : null
}

// True if a fetched hiscores result has nothing new over a prior snapshot
// row (same xp/level/rank, overall and per-skill).
// True if any xp or level changed. Rank-only movement (other players
// overtaking you) doesn't count, it isn't progress, and saving a whole new
// snapshot for it just bloats the table.
function progressUnchanged(prevRow, stats) {
  if (Number(prevRow.overall_xp) !== stats.overall.xp) return false
  if (prevRow.overall_level !== stats.overall.level) return false
  for (const [name, skill] of Object.entries(stats.skills)) {
    const prev = prevRow.skills[name]
    if (!prev || prev.xp !== skill.xp || prev.level !== skill.level) return false
  }
  return true
}

function ranksUnchanged(prevRow, stats) {
  if (prevRow.overall_rank !== stats.overall.rank) return false
  for (const [name, skill] of Object.entries(stats.skills)) {
    if (prevRow.skills[name]?.rank !== skill.rank) return false
  }
  return true
}

/**
 * Saves a snapshot only when xp or levels changed. If only ranks moved, the
 * newest snapshot's ranks are refreshed in place (captured_at untouched), so
 * the current rank stays accurate without a new row per check.
 */
export async function recordSnapshot(playerId, stats) {
  // The hiscores fetch already succeeded, note the check even if nothing changed (and that a Hardcore Worlds character was on the table).
  const checked = await pool.query(
    `WITH old AS (SELECT not_found_days, last_checked_at FROM players WHERE id = $1)
     UPDATE players SET last_checked_at = now(), hardcore_misses = 0, hardcore_miss_at = NULL, not_found_days = 0, not_found_since = NULL, not_found_at = NULL, nf_marked_at = NULL, nf_marked_by = NULL
     WHERE id = $1 RETURNING mode, hardcore_status, (SELECT not_found_days FROM old) AS was_missing_days, (SELECT last_checked_at FROM old) AS was_checked_at`,
    [playerId],
  )
  // Found again after being marked as off the hiscores (by coming back, or because the owner renamed the profile): the cached list drops the mark now,
  // and the notice that its name went missing goes from the bell.
  if (isOffHiscores(checked.rows[0]?.was_missing_days)) {
    await updatePlayerInList(playerId)
    await clearNameMissing(playerId)
  }
  // Not found for two or more days, or not checked for more than a day and a half (the checks come about daily at the slowest): what it gained since is
  // not a day's XP, so the snapshot saved now remembers when the player was last seen.
  const lastSeen = checked.rows[0]?.was_checked_at || null
  const gapFrom = lastSeen && ((checked.rows[0].was_missing_days ?? 0) >= 2 || Date.now() - new Date(lastSeen).getTime() > GAP_AFTER_MS) ? lastSeen : null
  const hardcore = checked.rows[0]?.mode === 'hardcore'
  if (hardcore && checked.rows[0].hardcore_status === 'left') await markHardcoreJoined(playerId)

  const prev = await pool.query(
    `SELECT id, overall_xp, overall_level, overall_rank, skills, life
     FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1`,
    [playerId],
  )
  // A Hardcore Worlds character that started again (any skill has less xp than before) begins a new life: its milestones start over too.
  const reset = hardcore && prev.rowCount > 0 && detectLifeChange(prev.rows[0], stats)
  const life = reset ? await startNewLife(playerId, prev.rows[0], stats) : prev.rows[0]?.life ?? 1
  // Boss kills, clues and minigame scores are kept as their own history, on every check (a clue scroll can change without any xp).
  await recordActivitiesSafe(playerId, stats.activities)
  if (prev.rowCount > 0 && progressUnchanged(prev.rows[0], stats)) {
    if (!ranksUnchanged(prev.rows[0], stats)) {
      await pool.query('UPDATE snapshots SET overall_rank = $2, skills = $3 WHERE id = $1', [
        prev.rows[0].id,
        stats.overall.rank,
        JSON.stringify(stats.skills),
      ])
    }
    return { saved: false }
  }

  await pool.query(
    `INSERT INTO snapshots (player_id, overall_xp, overall_level, overall_rank, skills, life, gap_from)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [playerId, stats.overall.xp, stats.overall.level, stats.overall.rank, JSON.stringify(stats.skills), life, gapFrom],
  )
  // Seeing xp go up (or the very first snapshot) is what keeps a player in the
  // hourly sync tier, see jobs/sync.js. Starting again counts as being active too.
  if (reset || prev.rowCount === 0 || stats.overall.xp > Number(prev.rows[0].overall_xp)) {
    await pool.query('UPDATE players SET last_xp_gain_at = now() WHERE id = $1', [playerId])
  }
  syncMilestonesSafe(playerId)
  checkRecordsSafe(playerId)
  // A 99 or 200m since the last check goes to the Discord channels of the player's clans (a new player, or a new life, has nothing to compare with).
  if (prev.rowCount > 0 && !reset) queueMilestonesSafe(playerId, prev.rows[0], stats)
  return { saved: true }
}

// `background` is for a name added in bulk (a clan being imported): its history waits behind anything a person asked for.
export async function addPlayer(rawUsername, { background = false } = {}) {
  const username = (rawUsername || '').trim()
  if (!username) {
    const err = new Error('An RSN is required.')
    err.status = 400
    throw err
  }

  // A name is looked up on the normal hiscores first; one that is only on Hardcore Worlds (a character made there) is tracked as that.
  let mode = 'main'
  let stats
  const existing = await pool.query('SELECT id, mode FROM players WHERE lower(username) = lower($1)', [username])
  // The old name of a renamed profile is that profile, not a new player.
  if (!existing.rows.length) {
    const now = await currentNameFor(username)
    if (now) {
      const err = new Error(`"${username}" is now called "${now}", and is already being tracked.`)
      err.status = 409
      throw err
    }
  }
  if (existing.rows.some((r) => r.mode === 'main')) {
    const err = new Error(`"${username}" is already being tracked.`)
    err.status = 409
    throw err
  }
  // Fetch first so a bad RSN never creates a row with no data behind it.
  try {
    stats = await fetchHiscores(username, 'main')
  } catch (err) {
    if (!(err instanceof PlayerNotFoundError)) throw err
    // Only on Hardcore Worlds and already tracked there: the same answer as any name that is already tracked, so callers just open its profile.
    if (existing.rows.some((r) => r.mode === 'hardcore')) {
      const dup = new Error(`"${username}" is already being tracked (on Hardcore Worlds).`)
      dup.status = 409
      throw dup
    }
    try {
      stats = await fetchHiscores(username, 'hardcore')
      mode = 'hardcore'
    } catch (second) {
      if (second instanceof PlayerNotFoundError) throw err
      throw second
    }
  }

  const client = await pool.connect()
  let playerId
  let liveCapturedAt
  try {
    await client.query('BEGIN')
    const inserted = await client.query(
      "INSERT INTO players (username, display_name, wom_import_status, last_checked_at, last_xp_gain_at, mode, hardcore_status, wom_import_background) VALUES ($1, $2, $3, now(), now(), $4, $5, $6) RETURNING id",
      [username, username, mode === 'hardcore' ? 'done' : 'pending', mode, mode === 'hardcore' ? 'active' : null, background],
    )
    playerId = inserted.rows[0].id
    const snapshot = await client.query(
      `INSERT INTO snapshots (player_id, overall_xp, overall_level, overall_rank, skills)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING captured_at`,
      [playerId, stats.overall.xp, stats.overall.level, stats.overall.rank, JSON.stringify(stats.skills)],
    )
    liveCapturedAt = snapshot.rows[0].captured_at
    await client.query('COMMIT')
    await recordActivitiesSafe(playerId, stats.activities)
    syncMilestonesSafe(playerId)
    checkRecordsSafe(playerId)
  } catch (err) {
    await client.query('ROLLBACK')
    // Two requests added the same new name at the same moment: the second one lost the race, which is the same answer as a name already tracked.
    if (err.code === '23505') {
      const dup = new Error(`"${username}" is already being tracked.`)
      dup.status = 409
      throw dup
    }
    throw err
  } finally {
    client.release()
  }

  await updatePlayerInList(playerId)

  // Legacy backfill from Wise Old Man can take well over a minute (WOM's
  // rate limit caps us at ~20 req/min, and dense history needs many pages),
  // so it runs in the background rather than blocking the response, the
  // player is already saved above. The UI polls wom_import_status to show
  // progress. Deliberately not awaited.
  if (mode === 'main') {
    runWomImportInBackground(playerId, username, liveCapturedAt, { background })
    // Look for a Hardcore Worlds character under the same name, in the background.
    ensureHardcoreRow(playerId).catch((err) => console.error(`[hardcore] lookup failed for "${username}":`, err.message))
  }

  return { playerId, mode }
}

// Manual trigger for the "Check Wise Old Man" button, only for a player
// who's never been checked (status 'none'); the button disappears once
// this succeeds, so there's nothing to re-trigger from the UI, but the
// atomic status flip below guards against a stray double-click anyway.
export async function startWomImport(id) {
  const player = await getPlayer(id)
  if (!player) {
    const err = new Error('Player not found.')
    err.status = 404
    throw err
  }

  const flipped = await pool.query(
    "UPDATE players SET wom_import_status = 'pending' WHERE id = $1 AND wom_import_status = 'none'",
    [id],
  )
  if (flipped.rowCount === 0) {
    const err = new Error('Wise Old Man history has already been checked for this player.')
    err.status = 409
    throw err
  }

  const latest = await pool.query(
    'SELECT captured_at FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1',
    [id],
  )
  const beforeDate = latest.rows[0]?.captured_at ?? new Date()

  await updatePlayerInList(id)
  runWomImportInBackground(id, player.username, beforeDate)
}

// A few imports at a time (one without a key, three with). Each one pages through Wise Old Man, rate limited for the whole server, and keeps only
// one page in memory, so a few together are safe; a few hundred dense accounts all held in memory at once is what ran the server out of memory
// before. The rest wait as 'pending'.
const womQueue = serialQueue({ concurrency: womHistoryConcurrency() })
const queuedImports = new Set()
// During a deploy the old and new server run side by side. Each player is locked while importing, because two imports of the same player at
// once each save every snapshot. One found locked is looked at again later, in case the server holding it stops before finishing.
const WOM_LOCK_SPACE = 872_431_200
const WOM_BUSY_RETRY_MS = 15_000
// Set when the server is shutting down (a deploy): no new history import starts, and the one running stops after its current page.
let womStopping = false

// A person who added their own player, or asked for the history, goes ahead of the members of a clan being imported (`background`), so
// 500 clan members do not make them wait hours. Which lane a player is in is saved, so it survives a restart.
function runWomImportInBackground(playerId, username, liveCapturedAt, { background = false } = {}) {
  if (queuedImports.has(playerId)) return
  queuedImports.add(playerId)
  const meta = { playerId, username, background, queuedAt: Date.now(), startedAt: null, snapshots: 0, stopped: false }
  womQueue.add(async () => {
    // The server is stopping: leave this one as it is in the database, the next server picks it up.
    if (womStopping) {
      queuedImports.delete(playerId)
      return
    }
    let ran = false
    meta.startedAt = Date.now()
    try {
      ran = await withAdvisoryLock(pool, WOM_LOCK_SPACE, playerId, () => runWomImport(playerId, username, liveCapturedAt, meta))
    } catch (err) {
      console.error(`[wom] could not start the import for "${username}": ${err.message}`)
    } finally {
      queuedImports.delete(playerId)
    }
    if (!ran) setTimeout(() => runWomImportInBackground(playerId, username, liveCapturedAt, { background }), WOM_BUSY_RETRY_MS).unref()
  }, { priority: !background, meta })
}

async function runWomImport(playerId, username, liveCapturedAt, meta) {
  try {
    // Another server may have finished it while it waited here.
    const { rows } = await pool.query('SELECT wom_import_status FROM players WHERE id = $1', [playerId])
    if (!['pending', 'running'].includes(rows[0]?.wom_import_status)) return await updatePlayerInList(playerId)
    await pool.query("UPDATE players SET wom_import_status = 'running' WHERE id = $1", [playerId])
    const count = await importWomHistory(playerId, username, liveCapturedAt, meta)
    // Cut off by a shutdown: it stays 'running', with its place saved, for the next server to carry on.
    if (meta?.stopped) return
    await pool.query("UPDATE players SET wom_import_status = 'done', wom_imported_count = $2 WHERE id = $1", [
      playerId,
      count,
    ])
    // Older history may now date milestones that were previously "before tracking".
    syncMilestonesSafe(playerId)
  } catch (err) {
    console.error(`Wise Old Man import failed for "${username}":`, err)
    await pool
      .query("UPDATE players SET wom_import_status = 'failed' WHERE id = $1", [playerId])
      .catch(() => {})
  }
  await updatePlayerInList(playerId)
}

/** The history imports waiting or running on this server, in the order they will run: [{ playerId, username, background, queuedAt, startedAt, snapshots, running }]. */
export function womQueueItems() {
  return womQueue.items().map((i) => ({ ...i.meta, running: i.running }))
}

/** Asks history imports to stop at the next page, and resolves when none is running any more (or after `waitMs`). For a server being shut down. */
export async function stopWomImports(waitMs = 20_000) {
  womStopping = true
  const until = Date.now() + waitMs
  while (womQueue.waiting > 0 && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 200))
  return womQueue.waiting === 0
}

/**
 * Run on start: an import that was waiting or running when the server stopped (a deploy, a crash) is picked up again, so the player is not left
 * on "importing" for good. A running one carries on from the page it had reached; whatever it had saved is kept (times already saved are skipped).
 * A person's own player goes ahead of clan members, as it did before the restart.
 */
export async function resumeWomImports() {
  const { rows } = await pool.query(
    `SELECT p.id, p.username, p.wom_import_background AS background,
            (SELECT min(captured_at) FROM snapshots s WHERE s.player_id = p.id AND s.captured_at >= p.created_at - interval '1 minute') AS first_live
     FROM players p
     WHERE p.mode = 'main' AND p.wom_import_status IN ('pending', 'running')
     ORDER BY p.wom_import_background, p.id
     LIMIT 5000`,
  )
  for (const r of rows) runWomImportInBackground(r.id, r.username, r.first_live ?? new Date(), { background: r.background })
  if (rows.length) console.log(`[wom] resuming ${rows.length} unfinished history import(s)`)
  return rows.length
}

// Backfills snapshots strictly older than the player's first live snapshot
// from Wise Old Man's history, so a brand-new player shows legacy data
// instead of starting from a blank slate. WOM's depth varies a lot per
// player, this is a best-effort import, not guaranteed full history.
// Saved a page at a time, so memory stays small however deep the history is.
async function importWomHistory(playerId, username, beforeDate, meta) {
  // Excludes timestamps we already have for this player, not just
  // duplicates within this WOM fetch, matters for the manual "Check Wise
  // Old Man" button, which can run against a player who (for whatever
  // reason) already has some overlapping history saved.
  const existing = await pool.query('SELECT captured_at FROM snapshots WHERE player_id = $1', [playerId])
  const seen = new Set(existing.rows.map((r) => r.captured_at.getTime()))
  const beforeMs = new Date(beforeDate).getTime()

  // Carries on from the page a cut-off import had reached; what it had already saved counts too.
  const { rows: place } = await pool.query('SELECT wom_import_offset FROM players WHERE id = $1', [playerId])
  const startOffset = place[0]?.wom_import_offset || 0
  let saved = 0
  if (startOffset > 0) {
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM snapshots WHERE player_id = $1 AND captured_at < $2', [playerId, beforeDate])
    saved = rows[0].n
  }
  if (meta) meta.snapshots = saved
  await streamWomHistory(
    username,
    async (page, { nextOffset }) => {
      const rows = newRows(page, beforeMs, seen)
      if (rows.length) {
        await pool.query(
          `INSERT INTO snapshots (player_id, captured_at, overall_xp, overall_level, overall_rank, skills)
           SELECT $1, * FROM unnest($2::timestamptz[], $3::bigint[], $4::int[], $5::int[], $6::jsonb[])`,
          [
            playerId,
            rows.map((s) => s.capturedAt),
            rows.map((s) => s.overall.xp),
            rows.map((s) => s.overall.level),
            rows.map((s) => s.overall.rank),
            rows.map((s) => JSON.stringify(s.skills)),
          ],
        )
        saved += rows.length
        if (meta) meta.snapshots = saved
      }
      // The place is saved after the page is, so a stop between the two only fetches that page again.
      await pool.query('UPDATE players SET wom_import_offset = $2 WHERE id = $1', [playerId, nextOffset])
    },
    {
      startOffset,
      shouldStop: () => {
        if (!womStopping) return false
        if (meta) meta.stopped = true
        return true
      },
    },
  )
  return saved
}

export async function getSnapshots(playerId) {
  const result = await pool.query(
    `SELECT captured_at, overall_xp, overall_level, overall_rank, skills, life, gap_from
     FROM snapshots
     WHERE player_id = $1
     ORDER BY captured_at ASC`,
    [playerId],
  )
  return result.rows.map(mapSnapshotRow)
}

/**
 * The snapshots a pace is measured from, oldest first: the player's tracked ones (from when TickGains started tracking them) in the last `days` days, and the newest
 * one before that as the starting point. The same as the site's tracked snapshots, without loading years of history.
 */
export async function getRecentTrackedSnapshots(playerId, days = 10) {
  const result = await pool.query(
    `SELECT captured_at, overall_xp, overall_level, overall_rank, skills, life, gap_from
     FROM snapshots
     WHERE player_id = $1
       AND captured_at >= GREATEST(
         (SELECT created_at - interval '1 minute' FROM players WHERE id = $1),
         COALESCE((SELECT max(captured_at) FROM snapshots WHERE player_id = $1 AND captured_at < now() - ($2 * interval '1 day')), '-infinity'::timestamptz)
       )
     ORDER BY captured_at ASC`,
    [playerId, days],
  )
  return result.rows.map(mapSnapshotRow)
}

/** One skill's saved XP and level over time, oldest first (the current life only, for a character that has started over). */
export async function getSkillHistory(playerId, skill) {
  const { rows } = await pool.query(
    `SELECT captured_at, (skills->$2->>'xp')::bigint AS xp, (skills->$2->>'level')::int AS level
     FROM snapshots
     WHERE player_id = $1 AND skills ? $2 AND life IS NOT DISTINCT FROM (SELECT life FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1)
     ORDER BY captured_at ASC`,
    [playerId, skill],
  )
  return rows.map((r) => ({ at: r.captured_at, xp: Number(r.xp), level: r.level }))
}

/** Just the most recent snapshot, for callers that don't need the full history. */
export async function getLatestSnapshot(playerId) {
  const result = await pool.query(
    `SELECT captured_at, overall_xp, overall_level, overall_rank, skills, life
     FROM snapshots
     WHERE player_id = $1
     ORDER BY captured_at DESC
     LIMIT 1`,
    [playerId],
  )
  return result.rows[0] ? mapSnapshotRow(result.rows[0]) : null
}

export async function refreshPlayer(id) {
  const player = await getPlayer(id)
  if (!player) {
    const err = new Error('Player not found.')
    err.status = 404
    throw err
  }
  const stats = await fetchPlayerHiscores(player)
  return recordSnapshot(player.id, stats)
}

const HARDCORE_PROBE_GAP_MS = 24 * 3_600_000

/**
 * Looks for a Hardcore Worlds character under a tracked name and starts tracking it when there is one. Cheap to call often: a name is only
 * looked up once every 24 hours (hcw_checked_at), and a character that is already tracked is left to the sync. Returns the character's player id or null.
 */
export async function ensureHardcoreRow(mainId) {
  const { rows } = await pool.query(
    "SELECT id, username, display_name, mode, hcw_checked_at, (SELECT id FROM players h WHERE h.username = p.username AND h.mode = 'hardcore') AS hardcore_id FROM players p WHERE id = $1",
    [mainId],
  )
  const main = rows[0]
  if (!main || main.mode !== 'main') return null
  if (main.hardcore_id) return main.hardcore_id
  if (main.hcw_checked_at && Date.now() - new Date(main.hcw_checked_at).getTime() < HARDCORE_PROBE_GAP_MS) return null
  await pool.query('UPDATE players SET hcw_checked_at = now() WHERE id = $1', [mainId])

  let stats
  try {
    stats = await fetchHiscores(main.username, 'hardcore')
  } catch (err) {
    if (err instanceof PlayerNotFoundError) return null
    throw err
  }
  const inserted = await pool.query(
    `INSERT INTO players (username, display_name, wom_import_status, last_checked_at, last_xp_gain_at, mode, hardcore_status)
     VALUES ($1, $2, 'done', now(), now(), 'hardcore', 'active') ON CONFLICT (username, mode) DO NOTHING RETURNING id`,
    [main.username, main.display_name],
  )
  if (!inserted.rows[0]) return null
  const id = inserted.rows[0].id
  await pool.query(
    `INSERT INTO snapshots (player_id, overall_xp, overall_level, overall_rank, skills) VALUES ($1, $2, $3, $4, $5)`,
    [id, stats.overall.xp, stats.overall.level, stats.overall.rank, JSON.stringify(stats.skills)],
  )
  await pool.query("INSERT INTO hardcore_events (player_id, kind, life, new_level, new_xp) VALUES ($1, 'joined', 1, $2, $3)", [id, stats.overall.level, stats.overall.xp])
  await recordActivitiesSafe(id, stats.activities)
  syncMilestonesSafe(id)
  await updatePlayerInList(id)
  return id
}
