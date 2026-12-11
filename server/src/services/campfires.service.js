import { pool } from '../db.js'
import { BASELINE_CUTOFF_SQL, baselineBeforeSql } from './players.service.js'
import { SKILL_NAMES } from './osrsHiscores.service.js'
import { keptCopy } from '../utils/keptCopy.js'
import { tellNewKeepers } from './themeNotices.service.js'
import { APP_TIMEZONE, addDays, localDay } from '../utils/dates.js'
import { STAGES, PHRASES, buildFires, campersFor, fireGains, gainsBetween, phraseText, stageOf } from '../utils/campfires.js'

const CAMPERS_MAX = 100
const SAYS_MAX = 6
const KEEP_DAYS = 14
const LANDED_PER_BUILD = 10
const LANDED_KEPT = 30

export class CampfireError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

// Everyone at the fires, worked out at most about twice a minute and shared. Only players who have gained XP since the day began are read.
const kept = keptCopy({ ttl: 30_000, minGap: 10_000, maxStale: 5 * 60_000, onError: (err) => console.error(`[campfires] could not rebuild: ${err.message}`) })

/** Says someone's XP has changed: the next request starts a rebuild. */
export function invalidateCampfires() {
  kept.expire()
}

/**
 * The players who gained XP in a game day that starts at `start` (SQL), each with their state then and at its end (`end`, SQL; the newest
 * there is when the day is still going), as buildFires reads them.
 */
async function playersOfDay({ start, end = null, params }) {
  const { rows } = await pool.query(
    `SELECT p.id, p.username, p.display_name, p.badge,
            EXISTS (SELECT 1 FROM profile_claims pc JOIN players cp ON cp.id = pc.player_id WHERE cp.username = p.username AND pc.status = 'verified') AS claimed,
            s.skills, b_day.skills AS base_skills
     FROM players p
     JOIN LATERAL (
       SELECT captured_at, skills, life FROM snapshots WHERE player_id = p.id ${end ? `AND captured_at < ${end}` : ''} ORDER BY captured_at DESC LIMIT 1
     ) s ON s.captured_at >= ${start}
     ${baselineBeforeSql('day', start)}
     WHERE p.mode = 'main' AND p.last_xp_gain_at >= ${start}`,
    params,
  )
  return rows.map((r) => ({ id: r.id, username: r.username, displayName: r.display_name, badge: r.badge, claimed: r.claimed, skills: r.skills, baseSkills: r.base_skills }))
}

// What the last reading held, and the XP seen to arrive since the day began (the newest last), which the page shows landing.
let last = null
let landed = []
let landings = 0

async function build() {
  const day = localDay(Date.now())
  const players = await playersOfDay({ start: BASELINE_CUTOFF_SQL.day, params: [APP_TIMEZONE] })
  const built = { day, builtAt: new Date().toISOString(), ...buildFires(players, SKILL_NAMES) }
  if (last?.day !== day) landed = []
  else {
    const fresh = gainsBetween(last.fires, built.fires).slice(0, LANDED_PER_BUILD)
    // Smallest first, so that the biggest is the newest.
    landed = [...landed, ...fresh.reverse().map((g) => ({ id: `${built.builtAt}#${++landings}`, ...g }))].slice(-LANDED_KEPT)
  }
  last = built
  return { ...built, landed }
}

// A copy from before 6 AM belongs to yesterday's fires, so a new day never waits behind it.
async function today() {
  const copy = await kept.get(build)
  if (copy.day === localDay(Date.now())) return copy
  kept.expire()
  return kept.get(build, { wait: true })
}

/** How many have warmed their hands at each fire today: Map of skill to count. */
async function warmCounts(day) {
  const { rows } = await pool.query('SELECT skill, count(*)::int AS n FROM campfire_warms WHERE day = $1 GROUP BY skill', [day])
  return new Map(rows.map((r) => [r.skill, r.n]))
}

// `faces`: the few who have added most, biggest first, for the pictures gathered round a fire.
const fireRow = (f, warms) => ({ skill: f.skill, xp: f.xp, count: f.campers.length, stage: stageOf(f.xp), warms: warms.get(f.skill) || 0, faces: f.campers.slice(0, 4).map((c) => ({ username: c.username, displayName: c.displayName, gain: c.gain })) })

// --- Finished days: the Firekeepers --------------------------------------------

/** Works out how a finished day's fires ended and keeps it. Does nothing when that day is already written, or nothing was lit. */
async function closeDay(day) {
  const { rows } = await pool.query('SELECT 1 FROM campfire_days WHERE day = $1 LIMIT 1', [day])
  if (rows.length) return
  const players = await playersOfDay({
    start: `($2::date + interval '6 hours') AT TIME ZONE $1`,
    end: `($2::date + interval '30 hours') AT TIME ZONE $1`,
    params: [APP_TIMEZONE, day],
  })
  const { fires } = buildFires(players, SKILL_NAMES)
  if (!fires.length) return
  await pool.query(
    `INSERT INTO campfire_days (day, skill, xp, campers, keeper_id, keeper_gain)
     SELECT $1::date, * FROM unnest($2::text[], $3::bigint[], $4::int[], $5::int[], $6::bigint[])
     ON CONFLICT (day, skill) DO NOTHING`,
    [day, fires.map((f) => f.skill), fires.map((f) => f.xp), fires.map((f) => f.campers.length), fires.map((f) => f.campers[0].id), fires.map((f) => f.campers[0].gain)],
  )
  // Not waited for: whoever asked for the day should not wait while winners are told.
  tellNewKeepers(fires.map((f) => f.campers[0].id))
}

// The first to ask after 6 AM closes yesterday; everyone else waits on the same work. A failure is tried again by the next request.
let closing = { day: '', done: null }
async function yesterday() {
  const day = addDays(localDay(Date.now()), -1)
  if (closing.day !== day) {
    const done = closeDay(day).catch((err) => {
      closing = { day: '', done: null }
      throw err
    })
    closing = { day, done }
  }
  await closing.done
  return day
}

const keeperOf = (r) => (r.username ? { username: r.username, displayName: r.display_name, gain: Number(r.keeper_gain) } : null)

/** Yesterday's fires, biggest first: { day, fires: [{ skill, xp, count, keeper }] }, or null when none burned. Never takes the page down with it. */
async function yesterdayFires() {
  try {
    const day = await yesterday()
    const { rows } = await pool.query(
      `SELECT d.skill, d.xp, d.campers, d.keeper_gain, p.username, p.display_name
       FROM campfire_days d LEFT JOIN players p ON p.id = d.keeper_id
       WHERE d.day = $1 ORDER BY d.xp DESC, d.skill`,
      [day],
    )
    return rows.length ? { day, fires: rows.map((r) => ({ skill: r.skill, xp: Number(r.xp), count: r.campers, keeper: keeperOf(r) })) } : null
  } catch (err) {
    console.error(`[campfires] yesterday could not be read: ${err.message}`)
    return null
  }
}

const RUNNERS_UP = 3
const STREAK_LOOKBACK = 60

/**
 * How a finished day ended, for its share picture: the winning fire (the biggest, or `rawSkill`'s) and its Firekeeper, the next biggest fires,
 * how many fires that Firekeeper took that day and for how many days running they have kept this one. Throws when there is nothing to show.
 */
export async function getResult(day, rawSkill = '') {
  const nothing = () => new CampfireError('No fires were recorded for that day.', 404)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T12:00:00Z`)) || day >= localDay(Date.now())) throw nothing()
  const wanted = rawSkill ? cleanSkill(rawSkill) : ''
  // The day just gone is only written once someone asks after 6 AM, and this may be the first to.
  if (day === addDays(localDay(Date.now()), -1)) await yesterday()
  const { rows } = await pool.query(
    `SELECT d.skill, d.xp, d.campers, d.keeper_id, d.keeper_gain, p.username, p.display_name
     FROM campfire_days d LEFT JOIN players p ON p.id = d.keeper_id
     WHERE d.day = $1 ORDER BY d.xp DESC, d.skill`,
    [day],
  )
  const at = wanted ? rows.findIndex((r) => r.skill === wanted) : 0
  const won = rows[at]
  if (!won) throw nothing()
  const fireOf = (r) => ({ skill: r.skill, xp: Number(r.xp), count: r.campers, keeper: keeperOf(r) })
  let streak = 0
  if (won.keeper_id) {
    const past = await pool.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, keeper_id FROM campfire_days WHERE skill = $1 AND day <= $2 ORDER BY day DESC LIMIT $3`,
      [won.skill, day, STREAK_LOOKBACK],
    )
    while (past.rows[streak]?.keeper_id === won.keeper_id && past.rows[streak].day === addDays(day, -streak)) streak++
  }
  return {
    day,
    ...fireOf(won),
    stage: stageOf(Number(won.xp)),
    keeperId: won.keeper_id ?? null,
    biggest: at === 0,
    streak,
    kept: won.keeper_id ? rows.filter((r) => r.keeper_id === won.keeper_id).length : 0,
    others: rows.filter((r) => r !== won).slice(0, RUNNERS_UP).map(fireOf),
  }
}

/** The fires a player kept yesterday, for the mark on their profile (held until the day now going ends): { day, fires: [{ skill, gain }] }. */
export async function getKept(username) {
  const day = await yesterday()
  const { rows } = await pool.query(
    `SELECT d.skill, d.keeper_gain FROM campfire_days d JOIN players p ON p.id = d.keeper_id
     WHERE d.day = $1 AND p.mode = 'main' AND lower(p.username) = lower($2) ORDER BY d.keeper_gain DESC`,
    [day, username],
  )
  return { day, fires: rows.map((r) => ({ skill: r.skill, gain: Number(r.keeper_gain) })) }
}

/**
 * The page's overview: { day, players, fires, mine, landed, yesterday, phrases }. `mine` is what the viewer's player (`me`) has put on each
 * fire today, `landed` the XP seen arriving lately, `yesterday` how the biggest three fires ended.
 */
export async function getCampfires({ me = '' } = {}) {
  const now = await today()
  const [warms, before] = await Promise.all([warmCounts(now.day), yesterdayFires()])
  return {
    day: now.day,
    updatedAt: now.builtAt,
    players: now.players,
    fires: now.fires.map((f) => fireRow(f, warms)),
    mine: fireGains(now.fires, me),
    landed: now.landed,
    yesterday: before ? { day: before.day, fires: before.fires.slice(0, 3) } : null,
    phrases: PHRASES,
    stages: STAGES.map(({ key, from }) => ({ key, from })),
  }
}

const cleanSkill = (raw) => {
  const skill = SKILL_NAMES.find((s) => s.toLowerCase() === String(raw || '').toLowerCase())
  if (!skill) throw new CampfireError('There is no fire for that.', 404)
  return skill
}

/** What has been said at a fire today, newest first. A name is only shown for someone signed in with a claimed profile. */
async function saysAt(day, skill, visitor) {
  const { rows } = await pool.query(
    `SELECT c.phrase, c.created_at, c.visitor_hash, p.username, p.display_name
     FROM campfire_says c LEFT JOIN players p ON p.id = c.player_id
     WHERE c.day = $1 AND c.skill = $2
     ORDER BY c.created_at DESC LIMIT $3`,
    [day, skill, SAYS_MAX],
  )
  return rows
    .map((r) => ({ text: phraseText(r.phrase), at: r.created_at, username: r.username || null, who: r.display_name || 'A visitor', mine: r.visitor_hash === visitor }))
    .filter((s) => s.text)
}

/** One fire: its figures, the campers (and the viewer's own row), yesterday's Firekeeper, whether this visitor has warmed their hands, and what has been said. */
export async function getFire(rawSkill, { me = '', visitor = '' } = {}) {
  const skill = cleanSkill(rawSkill)
  const now = await today()
  const fire = now.fires.find((f) => f.skill === skill) || { skill, xp: 0, campers: [] }
  const [before, warms, warmed, says] = await Promise.all([
    yesterdayFires(),
    pool.query('SELECT count(*)::int AS n FROM campfire_warms WHERE day = $1 AND skill = $2', [now.day, skill]),
    pool.query('SELECT 1 FROM campfire_warms WHERE day = $1 AND skill = $2 AND visitor_hash = $3', [now.day, skill, visitor]),
    saysAt(now.day, skill, visitor),
  ])
  return {
    day: now.day,
    ...fireRow(fire, new Map([[skill, warms.rows[0].n]])),
    ...campersFor(fire.campers, me, CAMPERS_MAX),
    keeper: before?.fires.find((f) => f.skill === skill)?.keeper || null,
    warmed: warmed.rowCount > 0,
    says,
  }
}

// Old days are no longer shown anywhere, so they are cleared out as new ones are written (once a day is plenty).
let tidied = ''
async function tidy(day) {
  if (tidied === day) return
  tidied = day
  const before = addDays(day, -KEEP_DAYS)
  await Promise.all([pool.query('DELETE FROM campfire_warms WHERE day < $1', [before]), pool.query('DELETE FROM campfire_says WHERE day < $1', [before])])
}

/** Warm your hands at today's fire (or take it back with `on` false). One per visitor per fire per day. Returns { warms, warmed }. */
export async function warmHands(rawSkill, visitor, on = true) {
  const skill = cleanSkill(rawSkill)
  const day = localDay(Date.now())
  await tidy(day)
  if (on) await pool.query('INSERT INTO campfire_warms (day, skill, visitor_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [day, skill, visitor])
  else await pool.query('DELETE FROM campfire_warms WHERE day = $1 AND skill = $2 AND visitor_hash = $3', [day, skill, visitor])
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM campfire_warms WHERE day = $1 AND skill = $2', [day, skill])
  return { warms: rows[0].n, warmed: Boolean(on) }
}

/** The player an account speaks as: the first profile it had verified, or null. */
async function speaker(userId) {
  if (!userId) return null
  const { rows } = await pool.query("SELECT player_id FROM profile_claims WHERE user_id = $1 AND status = 'verified' ORDER BY decided_at ASC LIMIT 1", [userId])
  return rows[0]?.player_id ?? null
}

/** Say one of the set phrases at today's fire. A visitor has one line at each fire: saying something else replaces it. Returns { says }. */
export async function sayAtFire(rawSkill, phrase, visitor, userId = null) {
  const skill = cleanSkill(rawSkill)
  if (!phraseText(phrase)) throw new CampfireError('That cannot be said at a fire.')
  const day = localDay(Date.now())
  await tidy(day)
  await pool.query(
    `INSERT INTO campfire_says (day, skill, visitor_hash, phrase, player_id) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (day, skill, visitor_hash) DO UPDATE SET phrase = EXCLUDED.phrase, player_id = EXCLUDED.player_id, created_at = now()`,
    [day, skill, visitor, phrase, await speaker(userId)],
  )
  return { says: await saysAt(day, skill, visitor) }
}

/** For the share picture and link preview: the fire, and what `me` has put on it today (null when nothing). */
export async function getFireCard(rawSkill, me = '') {
  const skill = cleanSkill(rawSkill)
  const now = await today()
  const fire = now.fires.find((f) => f.skill === skill) || { skill, xp: 0, campers: [] }
  const { you } = campersFor(fire.campers, me, 0)
  return { day: now.day, skill, xp: fire.xp, count: fire.campers.length, stage: stageOf(fire.xp), you: you ? { displayName: you.displayName, gain: you.gain, place: you.place } : null }
}
