import { pool } from '../db.js'
import { APP_TIMEZONE, DAY_START_HOUR } from '../utils/dates.js'
import { activityGains, bossTotals, clanWrapped, memberDayStats, memberGain } from '../utils/clanWrapped.js'
import { listClanCompetitions } from './competitions.service.js'
import { listClanBingo } from './bingo.service.js'

// A clan's year in review (see utils/clanWrapped.js). It reads a year of every member's snapshots, so the answer is kept for a while: it only
// moves when new snapshots land, and every page view and share picture asks for it.
const CACHE_MS = 10 * 60_000
// While a Wise Old Man import is still bringing members or their history in, the numbers move, so they are kept for less.
const FILLING_CACHE_MS = 60_000
const MAX_MEMBERS = 500
const cache = new Map()
const pending = new Map()

/** The year being told: the one that just ended during January, else this one (the same rule as player Wrapped). */
export function clanWrappedYear(raw, now = new Date()) {
  const n = Number(raw)
  if (Number.isInteger(n) && n >= 2020 && n <= now.getFullYear()) return n
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
}

const yearStart = (y) => `make_timestamptz(${y}, 1, 1, ${DAY_START_HOUR}, 0, 0, '${APP_TIMEZONE}')`

async function compute(clan, year) {
  const start = yearStart(year)
  const end = `${start} + interval '1 year'`
  const { rows: people } = await pool.query(
    `SELECT p.id, p.username, p.display_name, m.joined_at
     FROM clan_members m JOIN players p ON p.id = m.player_id
     WHERE m.clan_id = $1 ORDER BY m.joined_at LIMIT $2`,
    [clan.id, MAX_MEMBERS],
  )
  const ids = people.map((p) => p.id)
  if (!ids.length) return null

  // Each member's reading to measure the year from (the last one before it, else the first in it) and the last one in it.
  const reading = (where, order) =>
    pool.query(
      `SELECT DISTINCT ON (player_id) player_id, overall_xp, skills FROM snapshots
       WHERE player_id = ANY($1::int[]) AND ${where} ORDER BY player_id, captured_at ${order}`,
      [ids],
    )
  const readings = (list) => new Map(list.rows.map((r) => [r.player_id, { overallXp: Number(r.overall_xp), skills: r.skills }]))
  const [before, firstIn, last] = await Promise.all([
    reading(`captured_at < ${start}`, 'DESC'),
    reading(`captured_at >= ${start} AND captured_at < ${end}`, 'ASC'),
    reading(`captured_at < ${end}`, 'DESC'),
  ])
  const beforeBy = readings(before)
  const firstBy = readings(firstIn)
  const lastBy = readings(last)

  // What each member gained on each game day, from days that are at most two days apart (a longer gap cannot say which day the XP came on).
  const { rows: dayRows } = await pool.query(
    `WITH d AS (
       SELECT player_id, ((captured_at AT TIME ZONE $2) - interval '${DAY_START_HOUR} hours')::date AS day, max(overall_xp) AS xp
       FROM snapshots
       WHERE player_id = ANY($1::int[]) AND captured_at >= ${start} - interval '3 days' AND captured_at < ${end}
       GROUP BY 1, 2
     ), g AS (
       SELECT player_id, day, xp - lag(xp) OVER w AS gain, day - lag(day) OVER w AS gap FROM d WINDOW w AS (PARTITION BY player_id ORDER BY day)
     )
     SELECT player_id, to_char(day, 'YYYY-MM-DD') AS day, gain::float8 AS xp FROM g
     WHERE gain > 0 AND gap <= 2 AND day >= ($3 || '-01-01')::date AND day <= ($3 || '-12-31')::date`,
    [ids, APP_TIMEZONE, String(year)],
  )
  const daysOf = new Map()
  const clanDays = new Map()
  for (const r of dayRows) {
    if (!daysOf.has(r.player_id)) daysOf.set(r.player_id, [])
    daysOf.get(r.player_id).push({ day: r.day, xp: r.xp })
    clanDays.set(r.day, (clanDays.get(r.day) || 0) + r.xp)
  }

  const [nines, acts, comps, bingos] = await Promise.all([
    pool.query(
      `SELECT p.display_name, p.username, m.skill, m.occurred_at FROM player_milestones m JOIN players p ON p.id = m.player_id
       WHERE m.player_id = ANY($1::int[]) AND m.milestone_type = 'skill_level' AND m.value = 99 AND m.occurred_at >= ${start} AND m.occurred_at < ${end}
       ORDER BY m.occurred_at`,
      [ids],
    ),
    pool.query(
      `SELECT DISTINCT ON (a.player_id, kind) a.player_id, kind, a.activities
       FROM activity_snapshots a
       CROSS JOIN LATERAL (VALUES ('latest'), ('base')) AS v(kind)
       WHERE a.player_id = ANY($1::int[]) AND (
         (kind = 'latest' AND a.captured_at < ${end}) OR
         (kind = 'base' AND a.captured_at < ${start})
       )
       ORDER BY a.player_id, kind, a.captured_at DESC`,
      [ids],
    ),
    listClanCompetitions(clan.id, 200),
    listClanBingo(clan.id, 50),
  ])

  // Boss kills measured the same way as XP: from the last reading before the year (none means from nothing, since a score only appears once earned).
  const readingsOf = new Map()
  for (const r of acts.rows) {
    const entry = readingsOf.get(r.player_id) || {}
    entry[r.kind] = r.activities
    readingsOf.set(r.player_id, entry)
  }
  const nameOf = new Map(people.map((p) => [p.id, p.display_name]))
  const bosses = bossTotals([...readingsOf.entries()].map(([id, v]) => ({ displayName: nameOf.get(id), base: v.base || {}, latest: v.latest || {} })))

  const members = people
    .map((p) => {
      const end = lastBy.get(p.id)
      // Nothing in the year (the last reading is from before it) means nothing gained.
      const inYear = firstBy.has(p.id)
      const g = inYear ? memberGain(beforeBy.get(p.id) || firstBy.get(p.id), end) : { xp: 0, startXp: 0, levels: 0, skills: {} }
      const r = readingsOf.get(p.id) || {}
      const a = activityGains(r.base || {}, r.latest || {})
      return { username: p.username, displayName: p.display_name, joinedAt: p.joined_at, ...g, kills: a.kills, clues: a.clues, days: memberDayStats(daysOf.get(p.id) || []) }
    })
    .filter((m) => m.displayName)

  const inYear = (iso) => iso && String(iso).slice(0, 4) === String(year)
  return clanWrapped({
    year,
    clan: { name: clan.name, slug: clan.slug },
    members,
    days: [...clanDays.entries()].map(([day, xp]) => ({ day, xp })).sort((a, b) => a.day.localeCompare(b.day)),
    ninetyNines: nines.rows.map((r) => ({ displayName: r.display_name, username: r.username, skill: r.skill, at: r.occurred_at })),
    bosses,
    competitions: comps.filter((c) => c.status === 'finished' && inYear(c.endsAt ? new Date(c.endsAt).toISOString() : null)),
    bingos: bingos.filter((b) => b.status === 'finished' && inYear(new Date(b.finishedAt || b.endsAt).toISOString())),
  })
}

/**
 * The years there is something to look back on, newest first: each year from the earliest saved reading of any member up to the year being told now
 * that actually has a year in review (a single reading from the last days of a year is not one; the answers are cached). `asked` is always among them.
 */
export async function clanWrappedYears(clan, asked, now = new Date()) {
  const clanId = clan.id
  const { rows } = await pool.query(
    `SELECT extract(year FROM min(s.captured_at))::int AS first
     FROM clan_members m JOIN LATERAL (SELECT captured_at FROM snapshots WHERE player_id = m.player_id ORDER BY captured_at LIMIT 1) s ON true
     WHERE m.clan_id = $1`,
    [clanId],
  )
  const newest = Math.max(clanWrappedYear(undefined, now), asked || 0)
  const oldest = Math.min(Math.max(rows[0]?.first || newest, 2020), asked || newest)
  const years = []
  for (let y = newest; y >= oldest; y--) {
    if (y === asked || (await getClanWrapped(clan, y))) years.push(y)
  }
  return years
}

/**
 * How much of a clan's past is still being brought in from Wise Old Man: { members } people whose history is still being fetched and { adding } people an
 * import has not added yet. Both are 0 for a clan that was not imported, or whose import is done.
 */
export async function historyFilling(clanId) {
  const [hist, imp] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS n FROM clan_members cm JOIN players p ON p.id = cm.player_id WHERE cm.clan_id = $1 AND p.wom_import_status IN ('pending', 'running')`,
      [clanId],
    ),
    pool.query(`SELECT jsonb_array_length(pending) AS n FROM clan_imports WHERE clan_id = $1 ORDER BY created_at DESC LIMIT 1`, [clanId]),
  ])
  return { members: hist.rows[0].n, adding: imp.rows[0]?.n || 0 }
}

/** The clan's year in numbers (see utils/clanWrapped.js), or null when there is not a year to show yet. */
export async function getClanWrapped(clan, year) {
  const key = `${clan.id}:${year}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < (hit.filling ? FILLING_CACHE_MS : CACHE_MS)) return hit.value
  if (!pending.has(key)) {
    pending.set(
      key,
      compute(clan, year)
        .then(async (value) => {
          const f = await historyFilling(clan.id).catch(() => ({ members: 0, adding: 0 }))
          cache.set(key, { at: Date.now(), value, filling: f.members + f.adding > 0 })
          return value
        })
        .finally(() => pending.delete(key)),
    )
  }
  return pending.get(key)
}
