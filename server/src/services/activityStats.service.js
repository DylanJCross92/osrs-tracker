import { pool } from '../db.js'
import { APP_TIMEZONE } from '../utils/dates.js'
import { activityRows } from '../utils/activities.js'
import { BASELINE_CUTOFF_SQL } from './players.service.js'

// The profile's windows, the same ones skill gains use (the game day, and the last 7 and 30 of them).
const PERIODS = ['day', 'week', 'month']

/**
 * A player's boss, clue and minigame scores for their profile: `{ since, changedAt, items }`, where `since` is when TickGains first saved them
 * (null when it never has) and each item is { name, score, rank, gains: { day, week, month } } (see activityRows).
 */
export async function getActivityStats(playerId) {
  const edge = (order) => pool.query(`SELECT captured_at, activities FROM activity_snapshots WHERE player_id = $1 ORDER BY captured_at ${order} LIMIT 1`, [playerId])
  const [latest, first] = await Promise.all([edge('DESC'), edge('ASC')])
  const newest = latest.rows[0]
  const oldest = first.rows[0]
  if (!newest) return { since: null, changedAt: null, items: [] }
  // A window's start is the newest reading before it (a row is only written when a score changes), or the first one ever when there is none.
  const starts = await Promise.all(
    PERIODS.map((period) =>
      pool.query(`SELECT activities FROM activity_snapshots WHERE player_id = $2 AND captured_at < ${BASELINE_CUTOFF_SQL[period]} ORDER BY captured_at DESC LIMIT 1`, [APP_TIMEZONE, playerId]),
    ),
  )
  const baselines = Object.fromEntries(PERIODS.map((period, i) => [period, (starts[i].rows[0] || oldest).activities]))
  return { since: oldest.captured_at, changedAt: newest.captured_at, items: activityRows(newest.activities, baselines) }
}

// How far back a score's history goes (the item goal page works out a pace from it).
const HISTORY = "now() - interval '90 days'"
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * One boss or activity's score over the last 90 days as a change log: `{ points: [{ at, score }] }`, oldest first, starting with the reading that
 * already held when the window opened. A score the hiscores did not list is 0.
 */
export async function getActivityHistory(playerId, name) {
  const { rows } = await pool.query(
    `(SELECT captured_at, activities FROM activity_snapshots WHERE player_id = $1 AND captured_at < ${HISTORY} ORDER BY captured_at DESC LIMIT 1)
     UNION ALL
     (SELECT captured_at, activities FROM activity_snapshots WHERE player_id = $1 AND captured_at >= ${HISTORY})
     ORDER BY captured_at`,
    [playerId],
  )
  const want = plain(name)
  const points = []
  let key = null
  for (const row of rows) {
    key ||= Object.keys(row.activities || {}).find((k) => plain(k) === want) || null
    const score = Number(key ? row.activities?.[key]?.[0] : 0) || 0
    // Only the readings where it moved: the rest say nothing new.
    if (points.at(-1)?.score !== score) points.push({ at: row.captured_at, score })
  }
  return { points }
}
