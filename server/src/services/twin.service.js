import { pool } from '../db.js'
import { achievementDefinitions } from './milestones.service.js'
import { getPlayerByUsername } from './players.service.js'
import { MIN_MARKS, MIN_SPAN_DAYS, crossingDays, knownMarks, lineUpMilestones, matchCurves, pairName, playStyle, rankTwins, spanOf, splitOf, thin, tierOf, whatCameNext } from '../utils/twin.js'

const DAY_MS = 86_400_000

// The twin of a player: whose total XP grew along the same curve (see utils/twin.js). Curves are kept in player_curves so a look-up compares one
// stored row per player rather than reading anyone's history.

async function readPoints(playerId) {
  const { rows } = await pool.query('SELECT captured_at, overall_xp FROM snapshots WHERE player_id = $1 ORDER BY captured_at ASC', [playerId])
  return rows.map((r) => ({ t: new Date(r.captured_at).getTime(), xp: Number(r.overall_xp) }))
}

const rowToCurve = (r) => ({ id: r.player_id, days: r.marks, totalXp: Number(r.total_xp), asOf: new Date(r.as_of).getTime() })

/** Works a player's curve out from their readings and keeps it. Null for a player with no readings. */
export async function buildCurve(playerId) {
  const points = await readPoints(playerId)
  if (!points.length) return null
  const days = crossingDays(points)
  const first = points[0]
  const last = points[points.length - 1]
  await pool.query(
    `INSERT INTO player_curves (player_id, marks, first_day, last_day, total_xp, as_of, built_at) VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (player_id) DO UPDATE SET marks = $2, first_day = $3, last_day = $4, total_xp = $5, as_of = $6, built_at = now()`,
    [playerId, JSON.stringify(days), Math.round(first.t / DAY_MS), Math.round(last.t / DAY_MS), last.xp, new Date(last.t)],
  )
  return { id: playerId, days, totalXp: last.xp, asOf: last.t }
}

// A curve a couple of days behind the newest reading is still the same shape, so it is not worked out again for every look-up.
const STALE_MS = 2 * DAY_MS

/** The stored curve of a player, worked out first when there is none or it has fallen behind. */
export async function ensureCurve(playerId) {
  const [{ rows: have }, { rows: latest }] = await Promise.all([
    pool.query('SELECT player_id, marks, total_xp, as_of FROM player_curves WHERE player_id = $1', [playerId]),
    pool.query('SELECT max(captured_at) AS at FROM snapshots WHERE player_id = $1', [playerId]),
  ])
  const newest = latest[0]?.at ? new Date(latest[0].at).getTime() : null
  if (newest == null) return null
  if (have[0] && newest - new Date(have[0].as_of).getTime() <= STALE_MS) return rowToCurve(have[0])
  return buildCurve(playerId)
}

// Every player's curve, kept for ten minutes (the nightly job changes them slowly).
const POOL_MS = 600_000
let poolCache = { at: 0, rows: [] }

async function loadPool() {
  if (Date.now() - poolCache.at < POOL_MS) return poolCache.rows
  const { rows } = await pool.query(`SELECT c.player_id, c.marks, c.total_xp, c.as_of FROM player_curves c JOIN players p ON p.id = c.player_id WHERE p.mode = 'main'`)
  const list = rows.map(rowToCurve).filter((c) => knownMarks(c.days) >= MIN_MARKS && spanOf(c.days) >= MIN_SPAN_DAYS)
  // An empty pool (the curves are still being built) is looked at again in 15 seconds, not ten minutes.
  poolCache = { at: list.length ? Date.now() : Date.now() - POOL_MS + 15_000, rows: list }
  return list
}

// Whether the curves are being built (or have never been built since the server started), so an empty pool is told as "getting ready", not "nobody".
let building = false
let builtOnce = false
export const curvesBuilding = () => building || !builtOnce

/** The nightly job: builds the curve of every player who has none or whose is behind. Returns how many it built. */
export async function refreshCurves() {
  building = true
  try {
    return await buildMissing()
  } finally {
    building = false
    builtOnce = true
    poolCache = { at: 0, rows: [] }
  }
}

async function buildMissing() {
  const { rows } = await pool.query(
    `SELECT p.id FROM players p
     JOIN LATERAL (SELECT max(captured_at) AS at FROM snapshots WHERE player_id = p.id) s ON true
     LEFT JOIN player_curves c ON c.player_id = p.id
     WHERE p.mode = 'main' AND s.at IS NOT NULL AND (c.player_id IS NULL OR s.at - c.as_of > interval '2 days')`,
  )
  let n = 0
  for (const { id } of rows) {
    if (await buildCurve(id)) n++
    // Gentle on the database: a breath between players, and what is built so far can already be matched against.
    await new Promise((r) => setTimeout(r, 10))
    if (n % 100 === 0) poolCache = { at: 0, rows: [] }
  }
  return n
}

// What a milestone is called on the site ("99 Fletching"), for the peek at what a twin did next.
let titles = null
function titleOf(type, skill, value) {
  titles ||= new Map(achievementDefinitions().map((d) => [`${d.type}:${d.skill}:${d.value}`, d.title]))
  return titles.get(`${type}:${skill}:${value}`) || null
}
const worthAPeek = (m) => (m.milestone_type === 'skill_level' && Number(m.value) === 99) || m.milestone_type === 'total_level' || m.milestone_type === 'total_xp' || (m.milestone_type === 'skill_xp' && Number(m.value) >= 50_000_000)

const CACHE_MS = 120_000
const cache = new Map()

/**
 * The twin of a player as the page and the share picture need it. status is 'ok', or why not: 'importing' (their history is still coming in), 'too_new'
 * (not enough history), 'nobody' (no one to compare with), 'no_pair' (the two asked for share too little), 'unsupported'.
 */
export async function getTwin(player, { withName = '' } = {}) {
  const key = `${player.id}:${String(withName).toLowerCase()}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const value = await work(player, withName)
  if (value.status === 'ok') {
    cache.set(key, { at: Date.now(), value })
    if (cache.size > 300) cache.delete(cache.keys().next().value)
  }
  return value
}

async function work(player, withName) {
  const who = { username: player.username, displayName: player.displayName }
  if (player.mode === 'hardcore') return { status: 'unsupported', player: who }
  if (player.womImportStatus === 'pending' || player.womImportStatus === 'running') return { status: 'importing', player: who }
  const mine = await ensureCurve(player.id)
  if (!mine || knownMarks(mine.days) < MIN_MARKS || spanOf(mine.days) < MIN_SPAN_DAYS) return { status: 'too_new', player: who, minDays: MIN_SPAN_DAYS }

  const everyone = (await loadPool()).filter((p) => p.id !== player.id)
  if (!everyone.length && !withName && curvesBuilding()) return { status: 'building', player: who }
  const ranked = rankTwins(mine.days, everyone)
  let chosen = ranked[0] || null
  let asked = null
  if (withName) {
    const other = await getPlayerByUsername(withName)
    if (other && other.id !== player.id && other.mode !== 'hardcore') {
      const theirs = await ensureCurve(other.id)
      const m = theirs && matchCurves(mine.days, theirs.days)
      if (!m) return { status: 'no_pair', player: who, other: { username: other.username, displayName: other.displayName } }
      chosen = { id: other.id, ...m }
      asked = other
    }
  }
  if (!chosen) return { status: 'nobody', player: who, pool: everyone.length + 1 }

  // The first twin that is clearly further along than this player (a week or more), for the peek at what is coming.
  const ahead = chosen.lag <= -7 ? chosen : ranked.find((r) => r.lag <= -7 && r.score >= 45) || null
  const others = ranked.filter((r) => r.id !== chosen.id && r.score >= 30).slice(0, 3)
  const scannedIds = everyone.length ? Array.from({ length: Math.min(14, everyone.length) }, () => everyone[Math.floor(Math.random() * everyone.length)].id) : []

  // Who plays like this player, and whose first 99 was the same skill, among the closest few dozen curves.
  const candidates = ranked.filter((r) => r.score >= 30).slice(0, 40)
  const lookIds = [...new Set([player.id, chosen.id, ...candidates.map((r) => r.id)])]
  const [latest, firsts] = await Promise.all([
    pool.query('SELECT DISTINCT ON (player_id) player_id, skills FROM snapshots WHERE player_id = ANY($1) ORDER BY player_id, captured_at DESC', [lookIds]),
    pool.query(
      `SELECT DISTINCT ON (player_id) player_id, skill FROM player_milestones
       WHERE player_id = ANY($1) AND milestone_type = 'skill_level' AND value = 99 AND occurred_at IS NOT NULL
       ORDER BY player_id, occurred_at ASC`,
      [lookIds],
    ),
  ])
  const skillsOf = new Map(latest.rows.map((r) => [r.player_id, r.skills]))
  const firstOf = new Map(firsts.rows.map((r) => [r.player_id, r.skill]))
  const styleOf = (id) => playStyle(skillsOf.get(id))
  const myStyle = styleOf(player.id)
  const kindredPicks = []
  if (myStyle && styleOf(chosen.id)?.key !== myStyle.key) {
    const r = candidates.find((c) => c.id !== chosen.id && styleOf(c.id)?.key === myStyle.key)
    if (r) kindredPicks.push({ kind: 'style', label: `Closest ${myStyle.label.toLowerCase()}`, r })
  }
  if (firstOf.get(player.id) && firstOf.get(chosen.id) !== firstOf.get(player.id)) {
    const r = candidates.find((c) => c.id !== chosen.id && !kindredPicks.some((k) => k.r.id === c.id) && firstOf.get(c.id) === firstOf.get(player.id))
    if (r) kindredPicks.push({ kind: 'first99', label: `First 99 in ${firstOf.get(player.id)} too`, r })
  }
  const ids = [...new Set([player.id, chosen.id, ahead?.id, ...others.map((o) => o.id), ...kindredPicks.map((k) => k.r.id), ...scannedIds].filter(Boolean))]

  const [names, miles, mineSeries, twinSeries] = await Promise.all([
    pool.query('SELECT id, username, display_name FROM players WHERE id = ANY($1)', [ids]),
    pool.query(
      `SELECT player_id, milestone_type, skill, value, occurred_at FROM player_milestones
       WHERE player_id = ANY($1) AND occurred_at IS NOT NULL`,
      [[...new Set([player.id, chosen.id, ahead?.id].filter(Boolean))]],
    ),
    readPoints(player.id),
    readPoints(chosen.id),
  ])
  const nameOf = new Map(names.rows.map((r) => [r.id, { username: r.username, displayName: r.display_name }]))
  const milestonesOf = (id, keep = (m) => m.milestone_type === 'skill_level' ? Number(m.value) === 99 : m.milestone_type === 'total_level' || m.milestone_type === 'total_xp') =>
    miles.rows.filter((m) => m.player_id === id && keep(m)).map((m) => ({ type: m.milestone_type, skill: m.skill, value: Number(m.value), at: new Date(m.occurred_at).getTime() }))

  let peek = null
  if (ahead) {
    const points = ahead.id === chosen.id ? twinSeries : await readPoints(ahead.id)
    const upcoming = miles.rows
      .filter((m) => m.player_id === ahead.id && worthAPeek(m))
      .map((m) => ({ title: titleOf(m.milestone_type, m.skill, Number(m.value)), at: new Date(m.occurred_at).getTime() }))
      .filter((m) => m.title)
    const items = whatCameNext(points, mine.totalXp, upcoming)
    if (items.length) peek = { who: nameOf.get(ahead.id), aheadDays: Math.abs(ahead.lag), items }
  }

  const seed = (player.id * 31 + chosen.id) | 0
  const pair = pairName(skillsOf.get(player.id), skillsOf.get(chosen.id))
  return {
    status: 'ok',
    minDays: MIN_SPAN_DAYS,
    player: nameOf.get(player.id) || who,
    twin: nameOf.get(chosen.id),
    asked: !!asked,
    match: { score: chosen.score, tier: tierOf(chosen.score), lag: chosen.lag, marks: chosen.marks, span: chosen.span, pool: everyone.length + 1 },
    nickname: pair,
    split: splitOf(skillsOf.get(player.id), skillsOf.get(chosen.id)),
    rows: lineUpMilestones(milestonesOf(player.id), milestonesOf(chosen.id), { seed }),
    chart: { a: thin(mineSeries).map((p) => [p.t, p.xp]), b: thin(twinSeries).map((p) => [p.t, p.xp]) },
    style: { a: myStyle, b: styleOf(chosen.id) },
    first99: { a: firstOf.get(player.id) || null, b: firstOf.get(chosen.id) || null },
    kindred: kindredPicks
      .map((k) => ({ kind: k.kind, label: k.label, ...nameOf.get(k.r.id), score: k.r.score, lag: k.r.lag, style: styleOf(k.r.id)?.label || null }))
      .filter((k) => k.username),
    others: others.filter((o) => !kindredPicks.some((k) => k.r.id === o.id)).map((o) => ({ ...nameOf.get(o.id), score: o.score, lag: o.lag })).filter((o) => o.username),
    peek,
    scanned: scannedIds.map((id) => nameOf.get(id)?.displayName).filter(Boolean),
  }
}
