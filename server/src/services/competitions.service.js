import { pool } from '../db.js'
import { SKILL_NAMES, fetchHiscores } from './osrsHiscores.service.js'
import { recordSnapshot } from './players.service.js'
import { FINALIZE_DEADLINE_MS, verifiedStart, cleanCompetitionInput, describeCompetition, exploreEntry, freezeResults, gainUnit, metricLabel, metricValue, skillGainsBetween, standings, winnersOf } from '../utils/competitions.js'
import { buildTrace, groupTotals, traceTimes } from '../utils/competitionTrace.js'
import { MAX_ACTIVE_COMPETITIONS } from '../utils/clans.js'
import { listActivityBoards } from './leaderboard.service.js'
import { competitionRecord } from '../utils/competitionRecord.js'
import { enqueueClanEvent } from './clanEvents.service.js'

/** An error that is safe to show as-is. */
export class CompetitionError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
// A little pause between hiscores requests, the same courtesy the hourly sync gives them.
const BETWEEN_PLAYERS_MS = 1000

/** A fresh hiscores check for one player, saved as a snapshot when anything changed. Returns true when the check worked. */
export async function refreshPlayer(player) {
  try {
    const stats = await fetchHiscores(player.username)
    await recordSnapshot(player.id, stats)
    return true
  } catch (err) {
    console.error(`[competitions] could not refresh "${player.username}": ${err.message}`)
    return false
  }
}

/**
 * The player's newest snapshot as { overallXp, skills, capturedAt }, or null. For a competition about an activity the snapshot is the newest
 * activity reading instead: { activities, capturedAt }. (A check where no score moved saves no new row, so the newest row is still what they have.)
 */
async function latestSnapshot(playerId, metric = 'overall_xp') {
  if (metric === 'activity') {
    const { rows } = await pool.query('SELECT activities, captured_at FROM activity_snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [playerId])
    return rows[0] ? { activities: rows[0].activities, capturedAt: rows[0].captured_at } : null
  }
  const { rows } = await pool.query('SELECT overall_xp, skills, captured_at FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [playerId])
  return rows[0] ? { overallXp: Number(rows[0].overall_xp), skills: rows[0].skills, capturedAt: rows[0].captured_at } : null
}

const shapeCompetition = (r) => ({
  id: r.id,
  clanId: r.clan_id,
  title: r.title,
  metric: r.metric,
  skill: r.skill,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
})

// --- creating and reading -------------------------------------------------------------------------------------------

/**
 * Starts a competition in a clan, for everyone who is in the clan now. It begins at its start time: the job at the bottom
 * of this file takes everyone's starting numbers from a fresh hiscores check at that moment.
 */
export async function createCompetition(clan, user, body) {
  // An activity has to be one the site has seen someone score in (the leaderboard's list), so a made-up name is refused.
  const activityNames = body?.metric === 'activity' ? (await listActivityBoards()).activities.map((a) => a.name) : null
  const parsed = cleanCompetitionInput(body, SKILL_NAMES, new Date(), activityNames)
  if (!parsed.ok) throw new CompetitionError(parsed.error)
  const { rows: open } = await pool.query(`SELECT count(*)::int AS n FROM competitions WHERE clan_id = $1 AND status IN ('scheduled', 'running')`, [clan.id])
  if (open[0].n >= MAX_ACTIVE_COMPETITIONS) throw new CompetitionError(`A clan can have ${MAX_ACTIVE_COMPETITIONS} competitions going at once. Wait for one to finish or cancel it.`, 409)
  const { rows: members } = await pool.query('SELECT player_id FROM clan_members WHERE clan_id = $1', [clan.id])
  if (!members.length) throw new CompetitionError('Add at least one member to the clan first.', 400)

  const { title, metric, skill, startsAt, endsAt } = parsed.value
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `INSERT INTO competitions (clan_id, title, metric, skill, starts_at, ends_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [clan.id, title, metric, skill, startsAt, endsAt, user.id],
    )
    for (const m of members) await client.query('INSERT INTO competition_members (competition_id, player_id) VALUES ($1, $2)', [rows[0].id, m.player_id])
    await client.query('COMMIT')
    // One that starts right now should not wait for the next minute.
    if (startsAt.getTime() <= Date.now() + 60_000) tick().catch((err) => console.error('[competitions] tick failed:', err.message))
    return shapeCompetition(rows[0])
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/** Entrants with their start, end and current XP in the competition's metric. */
async function loadMembers(c) {
  const { rows } = await pool.query(
    `SELECT cm.player_id, p.username, p.display_name, cm.joined_at, cm.start_xp, cm.start_at, cm.end_xp, cm.end_at, ls.overall_xp, ls.skills, la.activities, ss.skills AS start_skills, es.skills AS end_skills
     FROM competition_members cm
     JOIN players p ON p.id = cm.player_id
     LEFT JOIN LATERAL (SELECT overall_xp, skills FROM snapshots WHERE player_id = cm.player_id ORDER BY captured_at DESC LIMIT 1) ls ON true
     LEFT JOIN LATERAL (SELECT activities FROM activity_snapshots WHERE player_id = cm.player_id ORDER BY captured_at DESC LIMIT 1) la ON true
     -- The skills at the moment each entrant's start (and end) was taken: the newest snapshot up to then (a check that finds nothing new saves none, so it is the same numbers).
     LEFT JOIN LATERAL (SELECT skills FROM snapshots WHERE player_id = cm.player_id AND cm.start_at IS NOT NULL AND captured_at <= cm.start_at + interval '2 minutes' ORDER BY captured_at DESC LIMIT 1) ss ON true
     LEFT JOIN LATERAL (SELECT skills FROM snapshots WHERE player_id = cm.player_id AND cm.end_at IS NOT NULL AND captured_at <= cm.end_at + interval '2 minutes' ORDER BY captured_at DESC LIMIT 1) es ON true
     WHERE cm.competition_id = $1`,
    [c.id],
  )
  return rows.map((r) => ({
    playerId: r.player_id,
    username: r.username,
    displayName: r.display_name,
    joinedAt: r.joined_at,
    startAt: r.start_at,
    startXp: r.start_xp == null ? null : Number(r.start_xp),
    endXp: r.end_xp == null ? null : Number(r.end_xp),
    currentXp: r.overall_xp == null ? null : metricValue(c.metric, c.skill, { overallXp: Number(r.overall_xp), skills: r.skills, activities: r.activities }),
    // Where the XP came from is only told for XP races; a boss or clue race has no skills to break down.
    skillGains: c.metric === 'activity' ? null : skillGainsBetween(r.start_skills, r.end_at ? r.end_skills : r.skills),
  }))
}

/** A competition with its standing: frozen results once it has finished, otherwise worked out live. Null when there is none. */
export async function getCompetition(id) {
  const { rows } = await pool.query(
    `SELECT c.*, g.slug AS clan_slug, g.name AS clan_name, g.open_join AS clan_open_join FROM competitions c JOIN clans g ON g.id = c.clan_id WHERE c.id = $1`,
    [id],
  )
  if (!rows[0]) return null
  const row = rows[0]
  const competition = { ...shapeCompetition(row), clan: { slug: row.clan_slug, name: row.clan_name, openJoin: Boolean(row.clan_open_join) } }
  const members = row.status === 'finished' && row.results ? null : await loadMembers(row)
  const table = row.status === 'finished' && row.results ? row.results : standings(members, { startsAt: row.starts_at }).map(({ ...r }) => r)
  return { competition, standings: table, entrants: table.length }
}

const TRACE_ENTRANTS = 12

/**
 * How each entrant's gain grew over the competition, for the race trace on its page: { times: [ISO], series: [{ username, displayName, values }] },
 * the biggest finishers first (at most a dozen). Read from the saved hiscores checks, so it needs no new data. Null when there is no such competition;
 * empty for one that has not begun or was cancelled.
 */
export async function getCompetitionTrace(id) {
  const { rows } = await pool.query('SELECT * FROM competitions WHERE id = $1', [id])
  const c = rows[0]
  if (!c) return null
  const none = { times: [], series: [] }
  if (c.status === 'scheduled' || c.status === 'cancelled') return none
  const startMs = new Date(c.starts_at).getTime()
  const endMs = c.status === 'finished' ? new Date(c.ends_at).getTime() : Math.min(Date.now(), new Date(c.ends_at).getTime())
  const times = traceTimes(startMs, endMs)
  if (times.length < 2) return none

  const { rows: ms } = await pool.query(
    `SELECT cm.player_id, cm.start_xp, cm.start_at, p.username, p.display_name
     FROM competition_members cm JOIN players p ON p.id = cm.player_id WHERE cm.competition_id = $1`,
    [id],
  )
  if (!ms.length) return none
  const ids = ms.map((m) => m.player_id)
  const from = new Date(startMs - 24 * 3_600_000)
  const to = new Date(endMs + 2 * 60_000)
  // The one number the race is about, taken out of each saved check in the database (a skill's XP, overall XP, or a boss or clue score).
  const { rows: reads } =
    c.metric === 'activity'
      ? await pool.query(
          `SELECT player_id, captured_at, (activities -> $4::text ->> 0) AS v FROM activity_snapshots WHERE player_id = ANY($1::int[]) AND captured_at >= $2 AND captured_at <= $3 ORDER BY player_id, captured_at`,
          [ids, from, to, c.skill],
        )
      : c.metric === 'overall_xp'
        ? await pool.query(
            `SELECT player_id, captured_at, overall_xp AS v FROM snapshots WHERE player_id = ANY($1::int[]) AND captured_at >= $2 AND captured_at <= $3 ORDER BY player_id, captured_at`,
            [ids, from, to],
          )
        : await pool.query(
            `SELECT player_id, captured_at, (skills -> $4::text ->> 'xp') AS v FROM snapshots WHERE player_id = ANY($1::int[]) AND captured_at >= $2 AND captured_at <= $3 ORDER BY player_id, captured_at`,
            [ids, from, to, c.skill],
          )
  const readings = new Map()
  for (const r of reads) {
    if (!readings.has(r.player_id)) readings.set(r.player_id, [])
    // A skill or boss the hiscores leave out (unranked) is a score of nothing.
    readings.get(r.player_id).push({ at: new Date(r.captured_at).getTime(), value: r.v == null ? 0 : Number(r.v) })
  }
  const everyone = buildTrace({
    members: ms.map((m) => ({ playerId: m.player_id, username: m.username, displayName: m.display_name, startValue: m.start_xp == null ? null : Number(m.start_xp), startAtMs: m.start_at ? new Date(m.start_at).getTime() : null })),
    readings,
    times,
  })
  const series = everyone.slice(0, TRACE_ENTRANTS)
  return { times: times.map((t) => new Date(t).toISOString()), series: series.map(({ playerId, ...s }) => s), totals: groupTotals(everyone, times.length) }
}

/**
 * What a shared competition shows (its picture and its link preview): the title, the club, how it stands and the top five. Null when there is none.
 * `cacheKey` changes whenever the standing does, so the link's picture is fetched again when something moved.
 */
export async function getCompetitionShareData(id) {
  const found = await getCompetition(id)
  if (!found) return null
  const { competition: c, standings: table } = found
  const rows = table.map((r) => ({ rank: r.rank, username: r.username, displayName: r.displayName, gain: r.gain, pending: Boolean(r.pending) }))
  const text = describeCompetition({ ...c, entrants: found.entrants }, rows)
  return {
    id: c.id,
    title: c.title,
    clanName: c.clan.name,
    status: c.status,
    metricLabel: metricLabel(c),
    skill: c.metric === 'overall_xp' ? 'Overall' : c.skill,
    metric: c.metric,
    unit: gainUnit(c, 2),
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    entrants: found.entrants,
    rows: rows.slice(0, 5),
    ...text,
    cacheKey: `${c.status}-${rows.slice(0, 5).map((r) => `${r.username}${r.gain}`).join('-')}-${found.entrants}`.slice(0, 120),
  }
}

/** The clan's finished competitions before this one, newest first, with their winners: the clan's past winners. */
export async function pastWinners(clanId, exceptId, limit = 8) {
  const list = await listClanCompetitions(clanId, 40)
  return list.filter((c) => c.status === 'finished' && c.id !== exceptId).slice(0, limit).map((c) => ({ id: c.id, title: c.title, metric: c.metric, skill: c.skill, endsAt: c.endsAt, entrants: c.entrants, winners: c.winners }))
}

export async function cancelCompetition(competitionId) {
  const { rowCount } = await pool.query(`UPDATE competitions SET status = 'cancelled', finished_at = now() WHERE id = $1 AND status IN ('scheduled', 'running')`, [competitionId])
  if (!rowCount) throw new CompetitionError('That competition is not running any more.', 409)
}

/**
 * A clan's competitions for its page, newest first, with the winners of the finished ones.
 */
export async function listClanCompetitions(clanId, limit = 20) {
  const { rows } = await pool.query(
    `SELECT c.*, (SELECT count(*)::int FROM competition_members cm WHERE cm.competition_id = c.id) AS entrants
     FROM competitions c WHERE c.clan_id = $1 ORDER BY c.starts_at DESC LIMIT $2`,
    [clanId, limit],
  )
  return rows.map((r) => ({
    ...shapeCompetition(r),
    entrants: r.entrants,
    winners: r.status === 'finished' && Array.isArray(r.results) ? r.results.filter((x) => x.rank === 1 && x.gain > 0 && !x.pending).map((x) => ({ username: x.username, displayName: x.displayName, gain: x.gain })) : [],
  }))
}

// --- people joining and leaving -------------------------------------------------------------------------------------

/**
 * Puts a new clan member into the clan's competitions that have not finished. In a running one their starting XP is taken
 * now, from a fresh check (they are marked as a late joiner by the standings when it is past the start).
 */
export async function addEntrantToOpenCompetitions(clanId, player) {
  const { rows: open } = await pool.query(`SELECT * FROM competitions WHERE clan_id = $1 AND status IN ('scheduled', 'running')`, [clanId])
  for (const c of open) {
    await pool.query('INSERT INTO competition_members (competition_id, player_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [c.id, player.id])
    if (c.status === 'running') await setBaseline(c, player)
  }
}

export async function removeEntrantFromOpenCompetitions(clanId, playerId) {
  // In a running competition their starting number is kept, so coming back later puts it back (see setBaseline).
  await pool.query(
    `INSERT INTO competition_left (competition_id, player_id, start_xp, start_at)
     SELECT cm.competition_id, cm.player_id, cm.start_xp, cm.start_at FROM competition_members cm JOIN competitions c ON c.id = cm.competition_id
     WHERE cm.player_id = $2 AND c.clan_id = $1 AND c.status = 'running' AND cm.start_xp IS NOT NULL AND cm.start_at IS NOT NULL
     ON CONFLICT (competition_id, player_id) DO UPDATE SET start_xp = EXCLUDED.start_xp, start_at = EXCLUDED.start_at`,
    [clanId, playerId],
  )
  await pool.query(
    `DELETE FROM competition_members WHERE player_id = $2 AND competition_id IN (SELECT id FROM competitions WHERE clan_id = $1 AND status IN ('scheduled', 'running'))`,
    [clanId, playerId],
  )
}

// --- the job: starting and finishing ---------------------------------------------------------------------------------

/**
 * Records an entrant's starting XP from a fresh hiscores check taken now. Without a fresh check nothing is recorded: the
 * newest saved snapshot can be hours old, and using it would count XP gained before the competition started. The entrant
 * stays "waiting for a start" and the job tries again on its next pass.
 */
async function setBaseline(c, player) {
  // Someone coming back to a clan keeps the start they had: whatever they gained since the competition began, in or out of the clan, still counts.
  const { rows: kept } = await pool.query('DELETE FROM competition_left WHERE competition_id = $1 AND player_id = $2 RETURNING start_xp, start_at', [c.id, player.id])
  if (kept[0]) {
    await pool.query('UPDATE competition_members SET start_xp = $3, start_at = $4 WHERE competition_id = $1 AND player_id = $2 AND start_xp IS NULL', [c.id, player.id, kept[0].start_xp, kept[0].start_at])
    return true
  }
  if (!(await refreshPlayer(player))) return false
  const snap = await latestSnapshot(player.id, c.metric)
  if (!snap) return false
  // What TickGains already knows of them around the start counts: a late joiner keeps the XP they gained since the competition began, as long as the
  // snapshots show it was after the start (see verifiedStart). Without that, the count starts from the fresh check just taken.
  const start = await verifiedStartFor(c, player.id)
  const xp = start ? start.value : metricValue(c.metric, c.skill, snap)
  await pool.query('UPDATE competition_members SET start_xp = $3, start_at = $4 WHERE competition_id = $1 AND player_id = $2 AND start_xp IS NULL', [c.id, player.id, xp, start ? start.at : new Date()])
  return true
}

async function verifiedStartFor(c, playerId) {
  const pick = (r) => (r ? { capturedAt: r.captured_at, value: metricValue(c.metric, c.skill, { overallXp: r.overall_xp, skills: r.skills, activities: r.activities }) } : null)
  // XP is read from the skill snapshots, an activity's score from the activity snapshots.
  const table = c.metric === 'activity' ? 'activity_snapshots' : 'snapshots'
  const cols = c.metric === 'activity' ? 'activities, captured_at' : 'overall_xp, skills, captured_at'
  const [before, after] = await Promise.all([
    pool.query(`SELECT ${cols} FROM ${table} WHERE player_id = $1 AND captured_at <= $2 ORDER BY captured_at DESC LIMIT 1`, [playerId, c.starts_at]),
    pool.query(`SELECT ${cols} FROM ${table} WHERE player_id = $1 AND captured_at > $2 ORDER BY captured_at ASC LIMIT 1`, [playerId, c.starts_at]),
  ])
  return verifiedStart(pick(before.rows[0]), pick(after.rows[0]))
}

async function setEnd(c, player, force) {
  const ok = await refreshPlayer(player)
  // Without a fresh check, the newest numbers on hand count, but only once it is clear the hiscores are not coming back.
  if (!ok && !force) return false
  const snap = await latestSnapshot(player.id, c.metric)
  if (!snap) return false
  const xp = metricValue(c.metric, c.skill, snap)
  await pool.query('UPDATE competition_members SET end_xp = $3, end_at = $4 WHERE competition_id = $1 AND player_id = $2 AND end_xp IS NULL', [c.id, player.id, xp, ok ? new Date() : snap.capturedAt])
  return true
}

async function membersOf(competitionId, where = '') {
  const { rows } = await pool.query(
    `SELECT cm.player_id AS id, p.username FROM competition_members cm JOIN players p ON p.id = cm.player_id WHERE cm.competition_id = $1 ${where} ORDER BY cm.player_id`,
    [competitionId],
  )
  return rows
}

async function startDue() {
  const { rows } = await pool.query(`SELECT id FROM competitions WHERE status = 'scheduled' AND starts_at <= now() ORDER BY starts_at`)
  for (const { id } of rows) {
    // Claimed atomically, so two overlapping runs never start the same competition.
    const { rows: claimed } = await pool.query(`UPDATE competitions SET status = 'running', started_at = now() WHERE id = $1 AND status = 'scheduled' RETURNING *`, [id])
    if (!claimed[0]) continue
    const players = await membersOf(id, 'AND cm.start_xp IS NULL')
    for (const p of players) {
      await setBaseline(claimed[0], p)
      await delay(BETWEEN_PLAYERS_MS)
    }
    console.log(`[competitions] started "${claimed[0].title}" with ${players.length} entrants`)
    const c = claimed[0]
    await enqueueClanEvent(c.clan_id, 'competition_started', { id: c.id, title: c.title, metric: c.metric, skill: c.skill, endsAt: c.ends_at }, `cstart:${c.id}`).catch((err) => console.error('[competitions] could not queue the start post:', err.message))
  }
}

/** Gives a starting number to anyone in a running competition who has none (late joiners, failed checks), a few at a time. */
async function fillMissingBaselines(limit = 15) {
  const { rows } = await pool.query(
    `SELECT c.id AS cid, cm.player_id AS id, p.username FROM competition_members cm
     JOIN competitions c ON c.id = cm.competition_id AND c.status = 'running'
     JOIN players p ON p.id = cm.player_id
     WHERE cm.start_xp IS NULL ORDER BY c.id, cm.player_id LIMIT $1`,
    [limit],
  )
  for (const r of rows) {
    const { rows: c } = await pool.query('SELECT * FROM competitions WHERE id = $1', [r.cid])
    if (c[0]) await setBaseline(c[0], r)
    await delay(BETWEEN_PLAYERS_MS)
  }
}

async function finalizeDue() {
  const { rows } = await pool.query(`SELECT * FROM competitions WHERE status = 'running' AND ends_at <= now() ORDER BY ends_at`)
  for (const c of rows) {
    const force = Date.now() > new Date(c.ends_at).getTime() + FINALIZE_DEADLINE_MS
    const pending = await membersOf(c.id, 'AND cm.end_xp IS NULL')
    for (const p of pending) {
      await setEnd(c, p, force)
      await delay(BETWEEN_PLAYERS_MS)
    }
    const stillOpen = await membersOf(c.id, 'AND cm.end_xp IS NULL')
    if (stillOpen.length) continue // the hiscores are not answering: try again next minute, until the deadline
    // Anyone with no start (the hiscores never answered for them) is kept out of the ranking rather than guessed at.
    const members = await loadMembers(c)
    const final = freezeResults(standings(members, { startsAt: c.starts_at }))
    const { rowCount } = await pool.query(`UPDATE competitions SET status = 'finished', finished_at = now(), results = $2 WHERE id = $1 AND status = 'running'`, [c.id, JSON.stringify(final)])
    if (rowCount) {
      console.log(`[competitions] finished "${c.title}": ${final.length} entrants`)
      const results = final.slice(0, 10).map((r) => ({ rank: r.rank, displayName: r.displayName, gain: r.gain, pending: Boolean(r.pending) }))
      await enqueueClanEvent(c.clan_id, 'competition_finished', { id: c.id, title: c.title, metric: c.metric, skill: c.skill, endsAt: c.ends_at, entrants: final.length, results }, `cend:${c.id}`).catch((err) => console.error('[competitions] could not queue the finish post:', err.message))
    }
  }
}

// Only one run at a time in this process, and one across instances (advisory lock), like the hourly sync.
const LOCK_KEY = 872_431_002
let running = false

/** One pass: start what is due, give late joiners their starting numbers, finish what is over. Safe to call at any time. */
export async function tick() {
  if (running) return { skipped: true }
  running = true
  const lock = await pool.connect()
  try {
    const { rows } = await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])
    if (!rows[0].ok) return { skipped: true }
    await startDue()
    await fillMissingBaselines()
    await finalizeDue()
    return { skipped: false }
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {})
    lock.release()
    running = false
  }
}

// --- Explore competitions ----------------------------------------------------------------------------------------------------

const EXPLORE_LIMIT = 12
const EXPLORE_TTL_MS = 60_000
let exploreCache = { at: 0, value: null }

/**
 * The competitions on the Clans page's Explore list: those running now (ending soonest first, each with who leads), those starting soon
 * (soonest first) and the latest finished ones with their winners. Public clans only, the site's own weekly race included (marked `official`).
 * Kept for a minute, since every visitor to the Clans page asks.
 */
export async function exploreCompetitions(now = Date.now()) {
  if (exploreCache.value && now - exploreCache.at < EXPLORE_TTL_MS) return exploreCache.value
  const head = `SELECT c.id, c.title, c.metric, c.skill, c.status, c.starts_at, c.ends_at, g.slug AS clan_slug, g.name AS clan_name, g.official`
  const from = `FROM competitions c JOIN clans g ON g.id = c.clan_id WHERE g.visibility = 'public' AND c.status = $1`
  const entrants = `(SELECT count(*)::int FROM competition_members cm WHERE cm.competition_id = c.id) AS entrants`
  const [live, soon, done] = await Promise.all([
    pool.query(`${head}, ${entrants} ${from} ORDER BY c.ends_at LIMIT $2`, ['running', EXPLORE_LIMIT]),
    pool.query(`${head}, ${entrants} ${from} ORDER BY c.starts_at LIMIT $2`, ['scheduled', EXPLORE_LIMIT]),
    pool.query(`${head}, c.results ${from} ORDER BY c.finished_at DESC NULLS LAST LIMIT $2`, ['finished', EXPLORE_LIMIT]),
  ])
  const running = await Promise.all(
    live.rows.map(async (row) => {
      let leader = null
      try {
        const found = await getCompetition(row.id)
        const first = winnersOf(found?.standings || [])[0]
        leader = first ? { username: first.username, displayName: first.displayName, gain: first.gain } : null
      } catch (err) {
        console.error('[explore] could not work out a leader:', err.message)
      }
      return exploreEntry(row, leader)
    }),
  )
  // Bingos sit in the same lists, merged by the same orders (a failure there must not take the competitions down).
  const bingos = await import('./bingo.service.js').then((m) => m.exploreBingos(EXPLORE_LIMIT)).catch((err) => {
    console.error('[explore] could not list bingos:', err.message)
    return { live: [], upcoming: [], completed: [] }
  })
  const byEnd = (a, b) => new Date(a.endsAt) - new Date(b.endsAt)
  const byStart = (a, b) => new Date(a.startsAt) - new Date(b.startsAt)
  const value = {
    live: [...running, ...bingos.live].sort(byEnd).slice(0, EXPLORE_LIMIT),
    upcoming: [...soon.rows.map((r) => exploreEntry(r)), ...bingos.upcoming].sort(byStart).slice(0, EXPLORE_LIMIT),
    // Finished ones stay newest first: competitions and bingos are interleaved by when they ended.
    completed: [...done.rows.map((r) => exploreEntry(r)), ...bingos.completed].sort((a, b) => new Date(b.endsAt) - new Date(a.endsAt)).slice(0, EXPLORE_LIMIT),
  }
  exploreCache = { at: now, value }
  return value
}

// --- a player's record ---------------------------------------------------------------------------------------------------------

/** A player's lifetime competition record (wins, podiums, badges, recent results), from every competition they finished. See utils/competitionRecord.js. */
export async function getCompetitionRecord(playerId) {
  const { rows } = await pool.query(
    `SELECT c.id, c.title, c.metric, c.skill, c.ends_at, c.results, g.official, g.name AS clan_name
     FROM competition_members cm
     JOIN competitions c ON c.id = cm.competition_id
     JOIN clans g ON g.id = c.clan_id
     WHERE cm.player_id = $1 AND c.status = 'finished' AND c.results IS NOT NULL
     ORDER BY c.ends_at DESC LIMIT 500`,
    [playerId],
  )
  return competitionRecord(rows, playerId)
}
