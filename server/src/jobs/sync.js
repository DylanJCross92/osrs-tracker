import cron from 'node-cron'
import { pool } from '../db.js'
import { fetchHiscores, HiscoresUnavailableError, PlayerNotFoundError } from '../services/osrsHiscores.service.js'
import { recordSnapshot, ensureHardcoreRow } from '../services/players.service.js'
import { recordHardcoreMiss } from '../services/hardcore.service.js'
import { recordNotFound } from '../services/hiscoresMiss.service.js'
import { invalidateDiscoverCache, getDiscover } from '../services/discover.service.js'
import { invalidateHomeCache } from '../services/home.service.js'
import { invalidateCampfires } from '../services/campfires.service.js'
import { sweepAccountTypes } from '../services/accountType.service.js'
import { fetchPlayerHiscores } from '../services/playerHiscores.service.js'

// Which characters are ironmen is read between the hourly sweeps, a batch at a time (see services/accountType.service.js). Tunable in .env:
//   ACCOUNT_TYPE_CHECK=off     turns it off
//   ACCOUNT_TYPE_BATCH         players looked at each hour (default 150)
const ACCOUNT_TYPE_CRON = '30 * * * *'
const ACCOUNT_TYPE_ENABLED = process.env.ACCOUNT_TYPE_CHECK !== 'off'
const ACCOUNT_TYPE_BATCH = Math.max(1, Number(process.env.ACCOUNT_TYPE_BATCH) || 150)

// Hourly, on the hour. Override in .env (e.g. a shorter interval while
// testing) via SYNC_CRON.
const SYNC_CRON = process.env.SYNC_CRON || '0 * * * *'

// A few players are fetched at once (each worker waits between its own requests, a base delay plus a little random jitter so
// requests are not perfectly periodic). The total request rate is about CONCURRENCY / (the delay + the fetch time): 3 workers is
// roughly 2.5 requests a second, a third of the time a one-at-a-time sweep takes. Set SYNC_CONCURRENCY=1 to go back to one at a time.
const CONCURRENCY = Math.max(1, Number(process.env.SYNC_CONCURRENCY) || 3)
const BASE_DELAY_MS = 1000
const JITTER_MS = 400

// If the hiscores themselves are down or rate-limiting us (each failed fetch
// has already retried with backoff), keep hammering would only make it
// worse: after this many in a row, end the run and try again next hour.
const MAX_CONSECUTIVE_OUTAGES = 3

// --- Sync tiers --------------------------------------------------------
// How often a player is checked follows how recently they gained XP:
//   hot   gained within HOT_HOURS: every hourly run
//   warm  gained within ACTIVE_WINDOW_DAYS: every few hours (WARM_MIN_GAP_MINUTES)
//   idle  anyone else: about once a day
// A profile view or "Refresh now" also resets a player's last-checked time, so anyone recently looked at isn't re-fetched
// redundantly. All the thresholds are env-tunable.
const HOT_HOURS = Number(process.env.SYNC_HOT_HOURS) || 6
const ACTIVE_WINDOW_DAYS = Number(process.env.SYNC_ACTIVE_DAYS) || 3
const HOT_MIN_GAP_MINUTES = Number(process.env.SYNC_ACTIVE_MIN_GAP_MINUTES) || 45
// 2h45 rather than 3h: with hourly runs, a check at 10:00:30 is due at the 13:00 run instead of slipping to 14:00.
const WARM_MIN_GAP_MINUTES = Number(process.env.SYNC_WARM_MIN_GAP_MINUTES) || 165
// 23.5h rather than 24h, for the same reason.
const IDLE_RECHECK_MINUTES = Number(process.env.SYNC_IDLE_RECHECK_MINUTES) || 23.5 * 60

// --- The closing sweep -------------------------------------------------------
// A "day" runs from 6:00 AM to 6:00 AM Eastern, and every figure for a day (a profile's week, streaks, leaderboards, top gainers, cards) measures
// from the newest snapshot at or before 6:00. The hourly sweep that starts at 6:00 saves each player's snapshot a little AFTER 6:00, and the
// one before it was taken at about 5:01, so everything played in between would count towards the new day. So once a day a sweep of the
// players who are likely to be playing is timed to END at 6:00: a prep job at 5:40 Eastern counts them, works out how long the sweep will
// take, and starts it that long before 6:00. Their last snapshot of the day is then within minutes of the boundary. Tunable in .env:
//   SYNC_BOUNDARY=off          turns it off
//   SYNC_BOUNDARY_WORKERS      players fetched at once during it (default 6, a little faster than the normal 3)
//   SYNC_BOUNDARY_MAX          the most players it will fetch (default 3000)
export const BOUNDARY_TZ = process.env.APP_TIMEZONE || 'America/New_York'
export const BOUNDARY_PREP_CRON = '40 5 * * *' // 5:40 AM, in BOUNDARY_TZ
export const BOUNDARY_PREP_MINUTES = 20 // from the prep job to 6:00
const BOUNDARY_ENABLED = process.env.SYNC_BOUNDARY !== 'off'
const BOUNDARY_WORKERS = Math.max(1, Number(process.env.SYNC_BOUNDARY_WORKERS) || 6)
const BOUNDARY_MAX = Math.max(1, Number(process.env.SYNC_BOUNDARY_MAX) || 3000)
// Players checked in the last few minutes do not need another look.
const BOUNDARY_RECENT_MINUTES = 4
// A worker's pace: the wait between its requests plus the time a fetch takes (about 0.4 s). Used only to plan the start time.
const WORKER_SECONDS_PER_PLAYER = (BASE_DELAY_MS + JITTER_MS / 2) / 1000 + 0.4

// Arbitrary constant key for the Postgres advisory lock that keeps two
// instances (or two overlapping runs) from syncing at the same time.
const SYNC_LOCK_KEY = 872_431_001

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let running = false
let runningLabel = ''

/**
 * Which players this run should check, and which tier each is in. Never-checked players always qualify; hot players unless they
 * were fetched very recently; warm players every few hours; idle players (no XP gain seen for ACTIVE_WINDOW_DAYS, falling back to
 * when they were added) only once their daily re-check is due.
 */
export async function selectDuePlayers() {
  const { rows } = await pool.query(
    `WITH p AS (
       SELECT id, username, mode, last_checked_at,
              EXISTS (SELECT 1 FROM profile_claims pc WHERE pc.player_id = players.id AND pc.status = 'verified') AS claimed,
              COALESCE(last_xp_gain_at, created_at) AS seen,
              -- Anyone in a running competition is checked as often as a hot player, however quiet they have been.
              (id IN (SELECT cm.player_id FROM competition_members cm JOIN competitions c ON c.id = cm.competition_id WHERE c.status = 'running')) AS racing
       FROM players
     ), t AS (
       SELECT *, CASE
                   WHEN racing OR seen >= now() - ($1::numeric * interval '1 hour') THEN 'hot'
                   WHEN seen >= now() - ($2::int * interval '1 day') THEN 'warm'
                   ELSE 'idle'
                 END AS tier
       FROM p
     )
     SELECT id, username, mode, claimed, tier, (tier <> 'idle') AS active
     FROM t
     WHERE last_checked_at IS NULL
        OR (tier = 'hot'  AND last_checked_at <= now() - ($3::numeric * interval '1 minute'))
        OR (tier = 'warm' AND last_checked_at <= now() - ($4::numeric * interval '1 minute'))
        OR (tier = 'idle' AND last_checked_at <= now() - ($5::numeric * interval '1 minute'))
     ORDER BY id ASC`,
    [HOT_HOURS, ACTIVE_WINDOW_DAYS, HOT_MIN_GAP_MINUTES, WARM_MIN_GAP_MINUTES, IDLE_RECHECK_MINUTES],
  )
  const { rows: total } = await pool.query('SELECT COUNT(*)::int AS n FROM players')
  return { due: rows, total: total[0].n }
}

/**
 * One sweep over every tracked player. Never runs concurrently with itself:
 * if the previous sweep is still going (in this process, or in another
 * instance holding the advisory lock) this returns immediately.
 */
// A sweep can take a while. New snapshots go into the live feed and the home page as they come in (at most every 20 seconds), not only when
// the whole sweep has finished.
let lastFeedTouch = 0
function touchFeed() {
  if (Date.now() - lastFeedTouch < 20_000) return
  lastFeedTouch = Date.now()
  invalidateDiscoverCache({ insights: false })
  invalidateHomeCache()
  invalidateCampfires()
}

export async function syncAllPlayers() {
  return afterCampfires(() => runSweep(selectDuePlayers))
}

/**
 * One sweep over the players `pick()` returns ({ due, total }). Both the hourly sweep and the closing sweep run through here, so they share the
 * lock (never two at once), the outage handling and the cache refresh. `concurrency` is how many are fetched at once. `stop()` turning true ends
 * the run after the fetches in hand. A `light` run (the campfires') is small and frequent: it only renews what new snapshots changed.
 */
async function runSweep(pick, { concurrency = CONCURRENCY, label = 'sync', stop = () => false, light = false } = {}) {
  if (running) {
    console.log(`[${label}] previous run still in progress, skipping`)
    return { skipped: true }
  }
  running = true
  runningLabel = label

  // Advisory locks belong to a session, so hold one dedicated connection for the whole run.
  const lockClient = await pool.connect()
  try {
    const { rows } = await lockClient.query('SELECT pg_try_advisory_lock($1) AS ok', [SYNC_LOCK_KEY])
    if (!rows[0].ok) {
      console.log('[sync] another instance is already syncing, skipping')
      return { skipped: true }
    }

    const startedAt = Date.now()
    const { due: players, total } = await pick()
    const count = (tier) => players.filter((p) => p.tier === tier).length
    const summary = { total, checked: players.length, skippedUntilDue: total - players.length, saved: 0, unchanged: 0, notFound: 0, failed: 0, aborted: false }
    if (!light || players.length) console.log(`[${label}] ${players.length} of ${total} players due (${count('hot')} hot, ${count('warm')} warm, ${count('idle')} idle daily re-checks); ${summary.skippedUntilDue} not due yet; ${concurrency} at a time`)
    let outages = 0

    async function checkPlayer(player) {
      try {
        const stats = await fetchPlayerHiscores(player)
        const result = await recordSnapshot(player.id, stats)
        result.saved ? summary.saved++ : summary.unchanged++
        if (result.saved) touchFeed()
        outages = 0
        // Owners of a claimed profile get their Hardcore Worlds character found without anyone having to open the page (at most one look a day).
        if (player.mode === 'main' && player.claimed) await ensureHardcoreRow(player.id).catch((err) => console.error(`[sync] hardcore lookup for "${player.username}": ${err.message}`))
      } catch (err) {
        if (err instanceof HiscoresUnavailableError) {
          summary.failed++
          outages++
          console.error(`[sync] "${player.username}": ${err.message}`)
          if (outages >= MAX_CONSECUTIVE_OUTAGES && !summary.aborted) {
            summary.aborted = true
            console.error(`[sync] hiscores unavailable ${outages}x in a row, ending this run early`)
          }
        } else if (err instanceof PlayerNotFoundError) {
          // Renamed / banned / never-logged-in accounts aren't an outage. A Hardcore Worlds character that is no longer on its table
          // has probably left (a Transfer): two misses a day apart mark it, see services/hardcore.service.js.
          summary.notFound++
          outages = 0
          await recordNotFound(player.id).catch((e) => console.error(`[sync] not-found count for "${player.username}": ${e.message}`))
          if (player.mode === 'hardcore') await recordHardcoreMiss(player.id).catch((e) => console.error(`[sync] hardcore miss for "${player.username}": ${e.message}`))
          console.error(`[sync] "${player.username}": ${err.message}`)
        } else {
          // One player's bad data shouldn't stop the rest of the batch.
          summary.failed++
          console.error(`[sync] failed to sync "${player.username}": ${err.message}`)
        }
      }
    }

    // Workers take the next player from the shared list; each pauses between its own requests. A run of outages stops all of them.
    let next = 0
    const worker = async () => {
      while (!summary.aborted && !stop() && next < players.length) {
        await checkPlayer(players[next++])
        await delay(BASE_DELAY_MS + Math.random() * JITTER_MS)
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, players.length) }, worker))

    if (light) {
      if (players.length) console.log(`[${label}] checked ${next} of ${players.length}: ${summary.saved} new snapshots, ${summary.failed} failed${summary.aborted ? ' (hiscores unavailable)' : ''}`)
      if (summary.saved) {
        invalidateDiscoverCache({ insights: false })
        invalidateHomeCache()
        invalidateCampfires()
      }
      return summary
    }

    console.log(
      `[${label}] done in ${Math.round((Date.now() - startedAt) / 1000)}s, checked ${summary.checked}/${summary.total}: ` +
        `${summary.saved} new snapshots, ${summary.unchanged} unchanged, ${summary.notFound} not found, ${summary.failed} failed` +
        (summary.aborted ? ' (run ended early: hiscores unavailable)' : ''),
    )

    // Fresh data landed, rebuild Discover's cached sections now, not on the next visitor's request.
    invalidateDiscoverCache()
    invalidateHomeCache()
    invalidateCampfires()
    getDiscover().catch((err) => console.error('[discover] warm failed:', err.message))
    return summary
  } finally {
    await lockClient.query('SELECT pg_advisory_unlock($1)', [SYNC_LOCK_KEY]).catch(() => {})
    lockClient.release()
    running = false
  }
}

/**
 * The players the closing sweep checks: those who gained XP lately (the hot ones), those in a running competition, and claimed players who have
 * been active within the warm window. Anyone looked at in the last few minutes is left out. The ones who gained XP longest ago come first and
 * the most recently active last, so the players most likely to be playing right now are fetched closest to 6:00.
 */
export async function selectBoundaryPlayers() {
  const { rows } = await pool.query(
    `WITH p AS (
       SELECT id, username, mode, last_checked_at, COALESCE(last_xp_gain_at, created_at) AS seen,
              EXISTS (SELECT 1 FROM profile_claims pc WHERE pc.player_id = players.id AND pc.status = 'verified') AS claimed,
              (id IN (SELECT cm.player_id FROM competition_members cm JOIN competitions c ON c.id = cm.competition_id WHERE c.status = 'running')) AS racing
       FROM players
     )
     SELECT id, username, mode, claimed, 'hot' AS tier, true AS active
     FROM p
     WHERE (racing OR seen >= now() - ($1::numeric * interval '1 hour') OR (claimed AND seen >= now() - ($2::int * interval '1 day')))
       AND (last_checked_at IS NULL OR last_checked_at <= now() - ($3::numeric * interval '1 minute'))
     ORDER BY seen ASC
     LIMIT $4`,
    [HOT_HOURS, ACTIVE_WINDOW_DAYS, BOUNDARY_RECENT_MINUTES, BOUNDARY_MAX],
  )
  return rows
}

/** How long (ms) a closing sweep of `count` players takes with `workers` at once, with a margin: the start is planned from it. */
export function boundarySweepMs(count, workers = BOUNDARY_WORKERS) {
  if (!(count > 0)) return 0
  return Math.ceil((count / Math.max(1, workers)) * WORKER_SECONDS_PER_PLAYER * 1.25 * 1000) + 30_000
}

/** How long after the prep job the closing sweep should start so that it ends at 6:00 (never later than the prep job plus the time to 6:00). */
export function boundaryStartDelayMs(count, { workers = BOUNDARY_WORKERS, minutesToBoundary = BOUNDARY_PREP_MINUTES } = {}) {
  const toBoundary = minutesToBoundary * 60_000
  return Math.min(Math.max(toBoundary - boundarySweepMs(count, workers), 0), toBoundary)
}

let boundaryTimer = null
/** The prep job (5:40 AM Eastern): counts who will be checked, then starts the sweep so that it finishes at 6:00. */
export async function planBoundarySweep() {
  try {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM players')
    const roster = await selectBoundaryPlayers()
    const wait = boundaryStartDelayMs(roster.length)
    console.log(`[boundary] ${roster.length} players to close the day with; the sweep starts in ${Math.round(wait / 1000)}s to end at 6:00 (${rows[0].n} tracked)`)
    clearTimeout(boundaryTimer)
    // If the hourly sweep from 5:00 is somehow still running, the closing sweep waits for it a little rather than being dropped.
    const start = (attempt = 1) => {
      afterCampfires(() => runSweep(async () => ({ due: await selectBoundaryPlayers(), total: rows[0].n }), { concurrency: BOUNDARY_WORKERS, label: 'boundary' }))
        .then((result) => {
          if (result?.skipped && attempt < 6) boundaryTimer = setTimeout(() => start(attempt + 1), 30_000)
        })
        .catch((err) => console.error('[boundary] sweep failed:', err))
    }
    boundaryTimer = setTimeout(start, wait)
    return { players: roster.length, waitMs: wait }
  } catch (err) {
    console.error('[boundary] could not plan the closing sweep:', err.message)
    return null
  }
}

// --- The campfires -----------------------------------------------------------
// Opening the Campfires page brings the players around the fires up to date: of those who gained XP most recently in the last day (and the
// visitor's own player), the ones not looked at for a few minutes. One run serves every visitor, runs are spaced out so that a busy page
// cannot flood the hiscores, and a run gives way as soon as a scheduled sweep is due. Tunable in .env:
//   CAMPFIRE_REFRESH=off          turns it off
//   CAMPFIRE_RECHECK_MINUTES      how long a check stays good for (default 10)
const CAMPFIRE_ENABLED = process.env.CAMPFIRE_REFRESH !== 'off'
const CAMPFIRE_RECHECK_MINUTES = Number(process.env.CAMPFIRE_RECHECK_MINUTES) || 10
// Only this many of the most recently active are kept up to date here (a run checks about one a second, so about five minutes at most).
// Everyone past it is covered by the hourly sweep.
const CAMPFIRE_MAX = 300
const CAMPFIRE_GAP_MS = 2 * 60_000
const CAMPFIRE_OUTAGE_GAP_MS = 15 * 60_000

let campfireRun = null
let campfireStop = false
let campfireNextAt = 0

/** Who a campfire run checks, the visitor's own player (`me`) first and then whoever gained XP most recently. */
export async function selectCampfirePlayers(me = '') {
  const { rows } = await pool.query(
    // The cap comes first and "checked a moment ago" second, so a following run does not move on down the list to those past the cap.
    `SELECT p.id, p.username, p.mode, 'hot' AS tier, true AS active,
            EXISTS (SELECT 1 FROM profile_claims pc WHERE pc.player_id = p.id AND pc.status = 'verified') AS claimed
     FROM (SELECT p.id, p.username, p.mode, p.last_checked_at, p.last_xp_gain_at
           FROM players p
           WHERE p.mode = 'main' AND (p.last_xp_gain_at >= now() - interval '24 hours' OR lower(p.username) = lower($1))
           ORDER BY (lower(p.username) = lower($1)) DESC, p.last_xp_gain_at DESC NULLS LAST
           LIMIT $3) p
     WHERE p.last_checked_at IS NULL OR p.last_checked_at <= now() - ($2::numeric * interval '1 minute')
     ORDER BY (lower(p.username) = lower($1)) DESC, p.last_xp_gain_at DESC NULLS LAST`,
    [me, CAMPFIRE_RECHECK_MINUTES, CAMPFIRE_MAX],
  )
  return rows
}

/** Starts a campfire run in the background unless a sweep is already going or one ran a moment ago. Returns whether it started. */
export function refreshCampfirePlayers({ me = '' } = {}) {
  if (!CAMPFIRE_ENABLED || running || Date.now() < campfireNextAt) return false
  campfireStop = false
  const pick = async () => {
    const due = await selectCampfirePlayers(me)
    return { due, total: due.length }
  }
  campfireRun = runSweep(pick, { label: 'campfires', stop: () => campfireStop, light: true })
    .then((result) => {
      campfireNextAt = Date.now() + (result?.aborted ? CAMPFIRE_OUTAGE_GAP_MS : CAMPFIRE_GAP_MS)
    })
    .catch((err) => {
      campfireNextAt = Date.now() + CAMPFIRE_OUTAGE_GAP_MS
      console.error('[campfires] refresh failed:', err.message)
    })
    .finally(() => {
      campfireRun = null
    })
  return true
}

/** Whether players are being checked right now. */
export const isSweeping = () => running
/** Which sweep of the hiscores is going ('sync', 'campfires', 'boundary'), or '' when none is. */
export const currentSweep = () => (running ? runningLabel : '')

// A scheduled sweep is never lost to a campfire run: that one is told to stop, and the sweep starts when it has.
function afterCampfires(sweep) {
  if (!campfireRun) return sweep()
  campfireStop = true
  return campfireRun.then(sweep)
}

export function startScheduler() {
  if (ACCOUNT_TYPE_ENABLED) {
    cron.schedule(ACCOUNT_TYPE_CRON, () => {
      // Not on top of a sweep that is still going: the two share the hiscores' patience.
      if (!running) sweepAccountTypes({ limit: ACCOUNT_TYPE_BATCH }).catch((err) => console.error('[account-type] run failed:', err))
    })
    console.log(`[account-type] ironman check scheduled (${ACCOUNT_TYPE_BATCH} players an hour)`)
  }
  if (BOUNDARY_ENABLED) {
    cron.schedule(BOUNDARY_PREP_CRON, () => planBoundarySweep(), { timezone: BOUNDARY_TZ })
    console.log(`[boundary] closing sweep for the 6:00 AM day boundary planned daily at 5:40 (${BOUNDARY_TZ})`)
  }
  cron.schedule(SYNC_CRON, () => {
    console.log('[sync] running scheduled hiscores sync...')
    syncAllPlayers().catch((err) => console.error('[sync] sync run failed:', err))
  })
  console.log(`[sync] hiscores sync scheduled ("${SYNC_CRON}")`)
}
