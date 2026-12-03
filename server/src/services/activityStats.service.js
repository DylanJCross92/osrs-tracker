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
