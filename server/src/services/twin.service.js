import { pool } from '../db.js'
import { achievementDefinitions } from './milestones.service.js'
import { getPlayerByUsername } from './players.service.js'
import { LEVEL_99_XP, MIN_MARKS, MIN_SPAN_DAYS, archetypeOf, confidenceOf, crossingDays, knownMarks, lineUpMilestones, matchCurves, pairName, playStyle, rankByStats, rankTwins, showdown, sharedSkill, skillKinds, skillLikeness, spanOf, spanWords, splitOf, statsMatch, thin, tierOf, totalXpOf, whatCameNext } from '../utils/twin.js'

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

// Every tracked player's newest skill XP, kept ten minutes, for the skill twin and the evil twin.
let skillCache = { at: 0, map: new Map() }
async function loadSkills() {
  if (Date.now() - skillCache.at < POOL_MS && skillCache.map.size) return skillCache.map
  const { rows } = await pool.query(
    `SELECT c.player_id, l.skills FROM player_curves c
     JOIN players p ON p.id = c.player_id AND p.mode = 'main'
     JOIN LATERAL (SELECT skills FROM snapshots WHERE player_id = c.player_id ORDER BY captured_at DESC LIMIT 1) l ON true`,
  )
  skillCache = { at: Date.now(), map: new Map(rows.map((r) => [r.player_id, r.skills])) }
  return skillCache.map
}
/** The newest skills of some players: from the kept list, and from the database for anyone not on it. */
async function skillsFor(ids) {
  const known = await loadSkills()
  const missing = ids.filter((id) => !known.has(id))
  const out = new Map(ids.filter((id) => known.has(id)).map((id) => [id, known.get(id)]))
  if (missing.length) {
    const { rows } = await pool.query('SELECT DISTINCT ON (player_id) player_id, skills FROM snapshots WHERE player_id = ANY($1) ORDER BY player_id, captured_at DESC', [missing])
    for (const r of rows) out.set(r.player_id, r.skills)
  }
  return out
}
const totalOf = totalXpOf

const CACHE_MS = 120_000
const cache = new Map()

/**
 * The twin of a player as the page and the share picture need it. status is 'ok', or why not: 'importing' (their history is still coming in), 'too_new'
 * (not enough history), 'nobody' (no one to compare with), 'no_pair' (the two asked for share too little), 'unsupported'.
 */
export async function getTwin(player, { withName = '', kind = '' } = {}) {
  const kindWanted = ['skill', 'evil', 'future'].includes(kind) ? kind : ''
  const key = `${player.id}:${String(withName).toLowerCase()}:${kindWanted}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const value = await work(player, withName, kindWanted)
  if (value.status === 'ok') {
    cache.set(key, { at: Date.now(), value })
    if (cache.size > 300) cache.delete(cache.keys().next().value)
  }
  return value
}

/**
 * The twin of a player with no history to speak of, from their current skills: the account with the most alike skill mix at a similar size. It has no curve,
 * so no race, milestones or prophecy, and it says it is a guess from stats. Returns 'too_new' only when there is not even one reading of the player.
 */
async function workByStats(player, who, withName, kindWanted) {
  const mineSkills = (await skillsFor([player.id])).get(player.id)
  const myTotal = totalOf(mineSkills)
  if (!mineSkills || !myTotal) return { status: 'too_new', player: who, minDays: MIN_SPAN_DAYS }
  const all = await loadSkills()
  const others = [...all].filter(([id]) => id !== player.id).map(([id, skills]) => ({ id, skills, total: totalOf(skills) }))
  if (!others.length) return !withName && curvesBuilding() ? { status: 'building', player: who } : { status: 'nobody', player: who, pool: 1 }
  const ranked = rankByStats(mineSkills, others)
  const kinds = skillKinds(mineSkills, myTotal, others)
  const kind = kindWanted === 'skill' || kindWanted === 'evil' ? kindWanted : 'xp'
  let chosen = ranked[0] || null
  let asked = null
  if (withName) {
    const other = await getPlayerByUsername(withName)
    if (other && other.id !== player.id && other.mode !== 'hardcore') {
      const theirs = (await skillsFor([other.id])).get(other.id)
      const m = theirs && statsMatch(mineSkills, theirs)
      if (!m) return { status: 'no_pair', player: who, other: { username: other.username, displayName: other.displayName } }
      chosen = { id: other.id, ...m }
      asked = other
    }
  } else if (kind !== 'xp' && kinds[kind]) {
    const theirs = all.get(kinds[kind].id)
    chosen = { id: kinds[kind].id, ...statsMatch(mineSkills, theirs) }
  }
  if (!chosen) return { status: 'nobody', player: who, pool: others.length + 1 }

  const picks = []
  const taken = () => new Set([chosen.id, ...picks.map((k) => k.id)])
  if (kinds.skill && !taken().has(kinds.skill.id)) picks.push({ kind: 'skill', label: 'Skill twin', id: kinds.skill.id, likeness: kinds.skill.likeness })
  if (kinds.evil && !taken().has(kinds.evil.id)) picks.push({ kind: 'evil', label: 'Evil twin', id: kinds.evil.id, likeness: kinds.evil.likeness })
  const nearby = ranked.filter((r) => r.id !== chosen.id && r.score >= 30 && !picks.some((k) => k.id === r.id)).slice(0, 3)
  const scannedIds = Array.from({ length: Math.min(14, others.length) }, () => others[Math.floor(Math.random() * others.length)].id)
  const ids = [...new Set([player.id, chosen.id, ...picks.map((k) => k.id), ...nearby.map((o) => o.id), ...scannedIds])]
  const [names, skillsOf] = await Promise.all([pool.query('SELECT id, username, display_name FROM players WHERE id = ANY($1)', [ids]), skillsFor(ids)])
  const nameOf = new Map(names.rows.map((r) => [r.id, { username: r.username, displayName: r.display_name }]))
  const styleOf = (id) => {
    const sk = skillsOf.get(id)
    const base = playStyle(sk)
    return base ? { ...base, archetype: archetypeOf(sk) } : null
  }
  const theirSkills = skillsOf.get(chosen.id)
  const poolSize = others.length + 1
  return {
    status: 'ok',
    kind,
    basis: 'stats',
    minDays: MIN_SPAN_DAYS,
    player: nameOf.get(player.id) || who,
    twin: nameOf.get(chosen.id),
    asked: !!asked,
    match: { score: chosen.score, tier: tierOf(chosen.score), lag: 0, marks: 0, span: 0, pool: poolSize },
    kindPool: poolSize,
    confidence: { level: 'stats', marks: 0, span: 0, pool: poolSize },
    likeness: skillLikeness(mineSkills, theirSkills),
    alike: sharedSkill(mineSkills, theirSkills),
    nickname: pairName(mineSkills, theirSkills),
    split: splitOf(mineSkills, theirSkills),
    rows: [],
    chart: { a: [], b: [] },
    style: { a: styleOf(player.id), b: styleOf(chosen.id) },
    first99: { a: null, b: null },
    showdown: null,
    kinds: picks
      .map((k) => {
        const split = k.kind === 'evil' ? splitOf(mineSkills, skillsOf.get(k.id)) : null
        const note = k.kind === 'evil' ? (split?.a && split?.b ? `${Math.round(k.likeness)}% alike. You went big on ${split.a.skill}, they on ${split.b.skill}` : `${Math.round(k.likeness)}% alike`) : `${Math.round(k.likeness)}% the same skill mix`
        const stat = k.kind === 'evil' ? { value: `${Math.round(k.likeness)}%`, label: 'alike', pct: k.likeness } : { value: `${Math.round(k.likeness)}%`, label: 'same skill mix', pct: k.likeness }
        const detail = k.kind === 'evil' ? (split?.a && split?.b ? `You went big on ${split.a.skill}, they on ${split.b.skill}` : 'Nothing like your mix') : 'Trains almost the same skills as you'
        return { kind: k.kind, label: k.label, note, stat, detail, ...nameOf.get(k.id) }
      })
      .filter((k) => k.username),
    follow: null,
    others: nearby.map((o) => ({ ...nameOf.get(o.id), score: o.score, lag: null })).filter((o) => o.username),
    peek: null,
    scanned: scannedIds.map((id) => nameOf.get(id)?.displayName).filter(Boolean),
  }
}

async function work(player, withName, kindWanted) {
  const who = { username: player.username, displayName: player.displayName }
  if (player.mode === 'hardcore') return { status: 'unsupported', player: who }
  if (player.womImportStatus === 'pending' || player.womImportStatus === 'running') return { status: 'importing', player: who }
  const mine = await ensureCurve(player.id)
  // Too little history to line up a curve (a player who just arrived, and whom Wise Old Man has little or nothing on): matched by current stats instead.
  if (!mine || knownMarks(mine.days) < MIN_MARKS || spanOf(mine.days) < MIN_SPAN_DAYS) return workByStats(player, who, withName, kindWanted)

  const everyone = (await loadPool()).filter((p) => p.id !== player.id)
  if (!everyone.length && !withName && curvesBuilding()) return { status: 'building', player: who }
  const byPace = rankTwins(mine.days, everyone)
  let ranked = byPace
  // The plain twin is the account that grew at your pace AND plays like you, so a skiller is not matched with a fighter who merely passed the same milestones.
  // The close curve matches are re-ordered by how much their skill mix looks like this player's; the pure pace match is offered separately.
  const plainPage = !withName && (!kindWanted || kindWanted === 'xp')
  if (plainPage) {
    const mineSkills = (await skillsFor([player.id])).get(player.id)
    const everySkills = mineSkills ? await loadSkills() : null
    const close = byPace.filter((r) => r.score >= 45).slice(0, 40)
    if (close.length > 1 && everySkills) {
      const fit = (r) => r.score * (0.4 + 0.6 * ((skillLikeness(mineSkills, everySkills.get(r.id)) ?? 50) / 100))
      const order = [...close].sort((x, y) => fit(y) - fit(x) || y.score - x.score)
      ranked = [...order, ...byPace.filter((r) => !order.includes(r))]
    }
  }
  let chosen = ranked[0] || null
  let asked = null
  const noMatch = { score: 0, lag: 0, marks: 0, span: 0 }
  const framed = kindWanted === 'skill' || kindWanted === 'evil'
  if (withName) {
    const other = await getPlayerByUsername(withName)
    if (other && other.id !== player.id && other.mode !== 'hardcore') {
      const theirs = await ensureCurve(other.id)
      const m = theirs && matchCurves(mine.days, theirs.days)
      // A skill twin or an evil twin may have grown nothing like this player, so the curves need not line up for those.
      if (!m && !(framed && theirs)) return { status: 'no_pair', player: who, other: { username: other.username, displayName: other.displayName } }
      chosen = { id: other.id, ...(m || noMatch) }
      asked = other
    }
  } else if (kindWanted === 'future') {
    chosen = ranked.find((r) => r.lag <= -7 && r.score >= 45) || chosen
  } else if (framed) {
    // The skill twin or evil twin straight from the page's own link: the account with the most or the least alike skill mix.
    const skills = await skillsFor([player.id])
    const mySkills = skills.get(player.id)
    const eligible = new Set(everyone.map((e) => e.id))
    const all = await loadSkills()
    const pick = skillKinds(mySkills, totalOf(mySkills), [...all].filter(([id]) => eligible.has(id)).map(([id, sk]) => ({ id, skills: sk, total: totalOf(sk) })))[kindWanted]
    if (pick) {
      const theirs = await ensureCurve(pick.id)
      const m = theirs && matchCurves(mine.days, theirs.days)
      chosen = { id: pick.id, ...(m || noMatch) }
    }
  }
  if (!chosen) return { status: 'nobody', player: who, pool: everyone.length + 1 }

  // The twin that is clearly further along than this player (a week or more), for the peek at what is coming. On the plain twin page another close match may stand in
  // when the twin is not ahead; on a pair or a kind of match only the two on the page are used, never a stranger.
  const ahead = chosen.lag <= -7 ? chosen : plainPage ? ranked.find((r) => r.lag <= -7 && r.score >= 45) || null : null
  const others = ranked.filter((r) => r.id !== chosen.id && r.score >= 30).slice(0, 3)
  const scannedIds = everyone.length ? Array.from({ length: Math.min(14, everyone.length) }, () => everyone[Math.floor(Math.random() * everyone.length)].id) : []

  // Everyone who plays like this player, in a few ways: the most alike skill mix, the least alike, a further-along account and the same personality or first 99.
  const candidates = ranked.filter((r) => r.score >= 30).slice(0, 40)
  const eligible = new Set(everyone.map((e) => e.id))
  const allSkills = await loadSkills()
  const baseIds = [player.id, chosen.id, ahead?.id, ...candidates.map((r) => r.id)].filter(Boolean)
  const [skillsOf, firsts] = await Promise.all([
    skillsFor([...new Set(baseIds)]),
    pool.query(
      `SELECT DISTINCT ON (player_id) player_id, skill FROM player_milestones
       WHERE player_id = ANY($1) AND milestone_type = 'skill_level' AND value = 99 AND occurred_at IS NOT NULL
       ORDER BY player_id, occurred_at ASC`,
      [[...new Set(baseIds)]],
    ),
  ])
  const firstOf = new Map(firsts.rows.map((r) => [r.player_id, r.skill]))
  const mySkills = skillsOf.get(player.id)
  const myTotal = totalOf(mySkills)
  const styleOf = (id) => {
    const sk = skillsOf.get(id)
    const base = playStyle(sk)
    return base ? { ...base, archetype: archetypeOf(sk) } : null
  }
  const myStyle = styleOf(player.id)
  const picks = []
  // How many accounts this kind of match was picked from: the skill pool for a skill or evil twin, the XP-curve pool for the rest.
  const skillPool = [...allSkills].filter(([id]) => eligible.has(id) && id !== player.id).length + 1
  const taken = () => new Set([chosen.id, ...picks.map((k) => k.id)])
  // Whoever grew at exactly your pace but plays differently stays one click away.
  if (plainPage && byPace[0] && byPace[0].id !== chosen.id && byPace[0].score >= 45) picks.push({ kind: 'pace', label: 'Pace twin', id: byPace[0].id, note: `${Math.round(byPace[0].score)}% curve match`, score: byPace[0].score })
  if (mySkills) {
    const kinds = skillKinds(mySkills, myTotal, [...allSkills].filter(([id]) => eligible.has(id) && id !== player.id).map(([id, sk]) => ({ id, skills: sk, total: totalOf(sk) })))
    if (kinds.skill && kinds.skill.id !== chosen.id) picks.push({ kind: 'skill', label: 'Skill twin', id: kinds.skill.id, note: `${Math.round(kinds.skill.likeness)}% the same skill mix`, likeness: kinds.skill.likeness })
    if (kinds.evil && kinds.evil.id !== chosen.id && !taken().has(kinds.evil.id)) picks.push({ kind: 'evil', label: 'Evil twin', id: kinds.evil.id, likeness: kinds.evil.likeness })
  }
  if (ahead && ahead.id !== chosen.id && !taken().has(ahead.id)) picks.push({ kind: 'future', label: 'Future self', id: ahead.id, note: `${spanWords(ahead.lag)} further along on the same curve` })
  if (myStyle?.archetype && styleOf(chosen.id)?.archetype?.key !== myStyle.archetype.key) {
    const r = candidates.find((c) => !taken().has(c.id) && styleOf(c.id)?.archetype?.key === myStyle.archetype.key)
    if (r) picks.push({ kind: 'archetype', label: `Another ${myStyle.archetype.label.replace(/^The /, '')}`, id: r.id, note: `${Math.round(r.score)}% curve match`, score: r.score })
  }
  if (firstOf.get(player.id) && firstOf.get(chosen.id) !== firstOf.get(player.id)) {
    const r = candidates.find((c) => !taken().has(c.id) && firstOf.get(c.id) === firstOf.get(player.id))
    if (r) picks.push({ kind: 'first99', label: `First 99 in ${firstOf.get(player.id)} too`, id: r.id, note: `${Math.round(r.score)}% curve match`, score: r.score })
  }
  const extraSkills = await skillsFor(picks.map((k) => k.id))
  const ids = [...new Set([player.id, chosen.id, ahead?.id, ...others.map((o) => o.id), ...picks.map((k) => k.id), ...scannedIds].filter(Boolean))]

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
  const first99At = (id) => milestonesOf(id).filter((m) => m.type === 'skill_level' && m.value === 99).reduce((t, m) => (t == null || m.at < t ? m.at : t), null)

  let peek = null
  let follow = null
  if (ahead) {
    const points = ahead.id === chosen.id ? twinSeries : await readPoints(ahead.id)
    const upcoming = miles.rows
      .filter((m) => m.player_id === ahead.id && worthAPeek(m))
      .map((m) => ({ title: titleOf(m.milestone_type, m.skill, Number(m.value)), at: new Date(m.occurred_at).getTime() }))
      .filter((m) => m.title)
    const items = whatCameNext(points, mine.totalXp, upcoming)
    if (items.length) peek = { who: nameOf.get(ahead.id), aheadDays: Math.abs(ahead.lag), items, other: ahead.id !== chosen.id }
    // The 99s the further-along twin has and this player does not yet: goals for the planner, in the order the twin got them.
    const aheadSkills = skillsOf.get(ahead.id)
    const goals = miles.rows
      .filter((m) => m.player_id === ahead.id && m.milestone_type === 'skill_level' && Number(m.value) === 99)
      .sort((x, y) => new Date(x.occurred_at) - new Date(y.occurred_at))
      .map((m) => ({ skill: m.skill, currentXp: Number(mySkills?.[m.skill]?.xp) || 0, targetXp: LEVEL_99_XP }))
      .filter((g) => g.skill && g.currentXp < LEVEL_99_XP && Number(aheadSkills?.[g.skill]?.xp) >= LEVEL_99_XP)
      .slice(0, 3)
    if (goals.length) follow = { who: nameOf.get(ahead.id), goals }
  }

  const theirSkills = skillsOf.get(chosen.id)
  const seed = (player.id * 31 + chosen.id) | 0
  const pair = pairName(mySkills, theirSkills)
  const kindOf = kindWanted || 'xp'
  return {
    status: 'ok',
    kind: kindOf,
    minDays: MIN_SPAN_DAYS,
    player: nameOf.get(player.id) || who,
    twin: nameOf.get(chosen.id),
    asked: !!asked,
    match: { score: chosen.score, tier: tierOf(chosen.score), lag: chosen.lag, marks: chosen.marks, span: chosen.span, pool: everyone.length + 1 },
    kindPool: kindWanted === 'skill' || kindWanted === 'evil' ? skillPool : everyone.length + 1,
    confidence: confidenceOf({ marks: chosen.marks, span: chosen.span, pool: everyone.length + 1 }),
    likeness: skillLikeness(mySkills, theirSkills),
    alike: sharedSkill(mySkills, theirSkills),
    nickname: pair,
    split: splitOf(mySkills, theirSkills),
    rows: lineUpMilestones(milestonesOf(player.id), milestonesOf(chosen.id), { seed }),
    chart: { a: thin(mineSeries).map((p) => [p.t, p.xp]), b: thin(twinSeries).map((p) => [p.t, p.xp]) },
    style: { a: myStyle, b: styleOf(chosen.id) },
    first99: { a: firstOf.get(player.id) || null, b: firstOf.get(chosen.id) || null },
    showdown: showdown({ points: mineSeries, skills: mySkills, first99At: first99At(player.id) }, { points: twinSeries, skills: theirSkills, first99At: first99At(chosen.id) }),
    kinds: picks
      .map((k) => {
        const them = extraSkills.get(k.id)
        const split = k.kind === 'evil' ? splitOf(mySkills, them) : null
        const note = k.kind === 'evil' ? (split?.a && split?.b ? `${Math.round(k.likeness)}% alike. You went big on ${split.a.skill}, they on ${split.b.skill}` : `${Math.round(k.likeness)}% alike`) : k.note
        // The big number on the tile: how alike, or how far ahead, with a 0-100 bar where there is a percentage.
        const stat = k.kind === 'future' ? { value: spanWords(ahead.lag), label: 'ahead of you' } : k.kind === 'skill' ? { value: `${Math.round(k.likeness ?? 0)}%`, label: 'same skill mix', pct: k.likeness } : k.kind === 'evil' ? { value: `${Math.round(k.likeness)}%`, label: 'alike', pct: k.likeness } : { value: `${Math.round(k.score ?? 0)}%`, label: 'curve match', pct: k.score }
        const detail = k.kind === 'evil' ? (split?.a && split?.b ? `You went big on ${split.a.skill}, they on ${split.b.skill}` : 'Nothing like your mix') : k.kind === 'skill' ? 'Trains almost the same skills as you' : k.kind === 'future' ? 'Further along on the same curve. See what they did next' : k.kind === 'pace' ? 'Grew at the same pace, with a different mix of skills' : k.kind === 'archetype' ? 'The same kind of player, on a different road' : 'Got their first 99 in the same skill'
        return { kind: k.kind, label: k.label, note, stat, detail, ...nameOf.get(k.id) }
      })
      .filter((k) => k.username),
    follow,
    others: others.filter((o) => !picks.some((k) => k.id === o.id)).map((o) => ({ ...nameOf.get(o.id), score: o.score, lag: o.lag })).filter((o) => o.username),
    peek,
    scanned: scannedIds.map((id) => nameOf.get(id)?.displayName).filter(Boolean),
  }
}
