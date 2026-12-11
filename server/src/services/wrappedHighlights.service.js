import { pool } from '../db.js'
import { APP_TIMEZONE, DAY_START_HOUR } from '../utils/dates.js'
import { keptCopy } from '../utils/keptCopy.js'
import { candidateIds, pickHighlights } from '../utils/wrappedHighlights.js'
import { getPlayer } from './players.service.js'
import { getWrapped, seasonYear } from './wrapped.service.js'

// A year's standouts hardly move within a few hours, and finding them reads everyone's year, so one copy is kept and rebuilt in the background.
const HOURS = 3600_000
const kept = keptCopy({ ttl: 6 * HOURS, maxStale: 48 * HOURS, onError: (err) => console.error(`[wrapped-highlights] could not rebuild: ${err.message}`) })

// The year runs from 6 AM on January 1st (the game day), in the site's time. $1 = year, $2 = hour the day starts, $3 = time zone.
const YEAR_START = `WITH y AS (SELECT make_timestamptz($1, 1, 1, $2, 0, 0, $3) AS start)`

// Each player's year from its first reading to its last: measured from the last reading before the year, else the first in it.
async function yearEnds(params) {
  const columns = 'overall_xp, overall_level, skills'
  const { rows } = await pool.query(
    `${YEAR_START}
     SELECT p.id, COALESCE(before.overall_xp, first.overall_xp) AS base_xp, COALESCE(before.overall_level, first.overall_level) AS base_level,
            COALESCE(before.skills, first.skills) AS base_skills, last.overall_xp, last.overall_level, last.skills
     FROM y
     CROSS JOIN players p
     JOIN LATERAL (SELECT ${columns} FROM snapshots WHERE player_id = p.id AND captured_at >= y.start AND captured_at < y.start + interval '1 year' ORDER BY captured_at DESC LIMIT 1) last ON true
     JOIN LATERAL (SELECT ${columns} FROM snapshots WHERE player_id = p.id AND captured_at >= y.start ORDER BY captured_at ASC LIMIT 1) first ON true
     LEFT JOIN LATERAL (SELECT ${columns} FROM snapshots WHERE player_id = p.id AND captured_at < y.start ORDER BY captured_at DESC LIMIT 1) before ON true
     WHERE p.mode = 'main'`,
    params,
  )
  return rows.map((r) => ({ id: r.id, baseXp: Number(r.base_xp), baseLevel: r.base_level, baseSkills: r.base_skills, xp: Number(r.overall_xp), level: r.overall_level, skills: r.skills }))
}

// Who trained the most game days in a row this year (readings no more than two days apart, as the year in review counts them).
async function longestStreaks(params) {
  const { rows } = await pool.query(
    `${YEAR_START},
     steps AS (
       SELECT s.player_id, ((s.captured_at AT TIME ZONE $3) - make_interval(hours => $2))::date AS day, s.overall_xp,
              lag(s.overall_xp) OVER w AS before_xp, s.captured_at - lag(s.captured_at) OVER w AS gap
       FROM snapshots s CROSS JOIN y
       WHERE s.captured_at >= y.start AND s.captured_at < y.start + interval '1 year'
       WINDOW w AS (PARTITION BY s.player_id ORDER BY s.captured_at)
     ),
     days AS (SELECT DISTINCT player_id, day FROM steps WHERE overall_xp > before_xp AND gap <= interval '48 hours'),
     runs AS (SELECT player_id, day - (row_number() OVER (PARTITION BY player_id ORDER BY day))::int AS run FROM days)
     SELECT r.player_id, count(*)::int AS n FROM runs r JOIN players p ON p.id = r.player_id AND p.mode = 'main'
     GROUP BY r.player_id, r.run ORDER BY n DESC LIMIT 40`,
    params,
  )
  return [...new Set(rows.map((r) => r.player_id))]
}

async function build() {
  const year = seasonYear()
  const params = [year, DAY_START_HOUR, APP_TIMEZONE]
  const ids = candidateIds(await yearEnds(params), await longestStreaks(params))
  const years = []
  // One at a time: this runs in the background and the server is small.
  for (const id of ids) {
    const player = await getPlayer(id)
    const wrapped = player ? await getWrapped(player, year) : null
    if (wrapped) years.push(wrapped)
  }
  return { year, cards: pickHighlights(years) }
}

/** The standout years in review: { year, cards: [{ key, label, unit, value, username, displayName, topSkill, months }] }. */
export function getWrappedHighlights() {
  return kept.get(build)
}
