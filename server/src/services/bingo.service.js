import { pool } from '../db.js'
import { SKILL_NAMES } from './osrsHiscores.service.js'
import { CompetitionError, refreshPlayer } from './competitions.service.js'
import { listActivityBoards } from './leaderboard.service.js'
import { enqueueClanEvent } from './clanEvents.service.js'
import { MAX_ACTIVE_BINGOS, describeTile, MAX_SOLO_PLAYERS, TEAM_COLOURS, TEAM_NAME_MAX, baselineFrom, cleanBingoInput, memberStats, cleanProof, goalOf, ranking, teamProgress, winnerOf } from '../utils/bingo.js'
import { FINALIZE_DEADLINE_MS } from '../utils/competitions.js'

// Clan bingo: leaders set a board of tiles, teams (or single players) work on it, and the hiscores tick the tiles that can be counted. See utils/bingo.js
// for the rules and schema.sql for the tables.
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const BETWEEN_PLAYERS_MS = 1000
const err = (message, status = 400) => new CompetitionError(message, status)
const lower = (s) => String(s || '').toLowerCase()

const shapeEvent = (r) => ({
  id: r.id,
  clanId: r.clan_id,
  title: r.title,
  mode: r.mode,
  size: r.size,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
})
const shapeTile = (t) => ({ id: t.id, position: t.position, kind: t.kind, name: t.name, target: Number(t.target), note: t.note })

/** The newest skills and activity scores for each player, as Map(playerId -> { skills, activities }). A player we have nothing for is missing. */
async function readings(playerIds, until = null) {
  if (!playerIds.length) return new Map()
  // `until` pins a finished bingo to how things stood when it ended, so its numbers do not keep growing afterwards.
  const [s, a] = await Promise.all([
    pool.query('SELECT DISTINCT ON (player_id) player_id, skills FROM snapshots WHERE player_id = ANY($1::int[]) AND ($2::timestamptz IS NULL OR captured_at <= $2) ORDER BY player_id, captured_at DESC', [playerIds, until]),
    pool.query('SELECT DISTINCT ON (player_id) player_id, activities FROM activity_snapshots WHERE player_id = ANY($1::int[]) AND ($2::timestamptz IS NULL OR captured_at <= $2) ORDER BY player_id, captured_at DESC', [playerIds, until]),
  ])
  const out = new Map()
  for (const r of s.rows) out.set(r.player_id, { skills: r.skills, activities: {} })
  // A player with no activity reading yet has scored nothing in any activity: an empty set, not an unknown.
  for (const r of a.rows) if (out.has(r.player_id)) out.get(r.player_id).activities = r.activities
  return out
}

// --- creating -------------------------------------------------------------------------------------------------------------

/** Starts a bingo in a clan. Leaders only (checked by the route). It begins at its start time; the job takes everyone's starting numbers then. */
export async function createBingo(clan, user, body) {
  const wantsActivities = Array.isArray(body?.tiles) && body.tiles.some((t) => t?.kind === 'activity')
  const activityNames = wantsActivities ? (await listActivityBoards()).activities.map((a) => a.name) : null
  const parsed = cleanBingoInput(body, SKILL_NAMES, new Date(), activityNames)
  if (!parsed.ok) throw err(parsed.error)
  const v = parsed.value
  const { rows: open } = await pool.query(`SELECT count(*)::int AS n FROM bingo_events WHERE clan_id = $1 AND status IN ('scheduled', 'running')`, [clan.id])
  if (open[0].n >= MAX_ACTIVE_BINGOS) throw err(`A clan can have ${MAX_ACTIVE_BINGOS} bingos going at once. Wait for one to finish or cancel it.`, 409)

  const { rows: members } = await pool.query(
    `SELECT p.id, p.username, p.display_name FROM clan_members cm JOIN players p ON p.id = cm.player_id WHERE cm.clan_id = $1 ORDER BY p.display_name`,
    [clan.id],
  )
  const byName = new Map(members.map((m) => [lower(m.username), m]))
  let teams
  if (v.mode === 'team') {
    teams = v.teams.map((t) => ({ name: t.name, players: t.players.map((u) => byName.get(u) || null) }))
    const missing = v.teams.flatMap((t) => t.players).find((u) => !byName.has(u))
    if (missing) throw err(`${missing} is not in this clan.`)
  } else {
    const picked = v.players ? v.players.map((u) => byName.get(u)) : members
    if (v.players && picked.some((m) => !m)) throw err(`${v.players[picked.findIndex((m) => !m)]} is not in this clan.`)
    if (picked.length < 2) throw err('A solo bingo needs at least two clan members.')
    if (picked.length > MAX_SOLO_PLAYERS) throw err(`A solo bingo has up to ${MAX_SOLO_PLAYERS} players. Pick who plays.`)
    teams = picked.map((m) => ({ name: (m.display_name || m.username).slice(0, TEAM_NAME_MAX), players: [m] }))
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `INSERT INTO bingo_events (clan_id, title, mode, size, starts_at, ends_at, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [clan.id, v.title, v.mode, v.size, v.startsAt, v.endsAt, user.id],
    )
    const ev = rows[0]
    for (let i = 0; i < v.tiles.length; i++) {
      const t = v.tiles[i]
      await client.query('INSERT INTO bingo_tiles (event_id, position, kind, name, target, note) VALUES ($1, $2, $3, $4, $5, $6)', [ev.id, i, t.kind, t.name, t.target, t.note])
    }
    for (let i = 0; i < teams.length; i++) {
      const { rows: tr } = await client.query('INSERT INTO bingo_teams (event_id, name, colour) VALUES ($1, $2, $3) RETURNING id', [ev.id, teams[i].name, TEAM_COLOURS[i % TEAM_COLOURS.length]])
      for (const p of teams[i].players) await client.query('INSERT INTO bingo_team_members (event_id, team_id, player_id) VALUES ($1, $2, $3)', [ev.id, tr[0].id, p.id])
    }
    await client.query('COMMIT')
    if (v.startsAt.getTime() <= Date.now() + 60_000) bingoTick().catch((e) => console.error('[bingo] tick failed:', e.message))
    return shapeEvent(ev)
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    throw e
  } finally {
    client.release()
  }
}

// --- reading --------------------------------------------------------------------------------------------------------------

/** For each team of the given events: which tile positions are done and when the latest was. Free squares count as done. */
async function teamStates(eventIds) {
  if (!eventIds.length) return new Map()
  const [teams, done, free] = await Promise.all([
    pool.query('SELECT id, event_id, name, colour FROM bingo_teams WHERE event_id = ANY($1::int[]) ORDER BY id', [eventIds]),
    pool.query(
      `SELECT p.team_id, array_agg(t.position) AS positions, max(p.done_at) AS last FROM bingo_progress p JOIN bingo_tiles t ON t.id = p.tile_id
       WHERE t.event_id = ANY($1::int[]) AND p.done_at IS NOT NULL GROUP BY p.team_id`,
      [eventIds],
    ),
    pool.query(`SELECT event_id, position FROM bingo_tiles WHERE event_id = ANY($1::int[]) AND kind = 'free'`, [eventIds]),
  ])
  const doneBy = new Map(done.rows.map((r) => [r.team_id, r]))
  const freeBy = new Map()
  for (const r of free.rows) freeBy.set(r.event_id, [...(freeBy.get(r.event_id) || []), r.position])
  const out = new Map()
  for (const t of teams.rows) {
    const d = doneBy.get(t.id)
    const positions = new Set([...(d?.positions || []), ...(freeBy.get(t.event_id) || [])])
    const list = out.get(t.event_id) || []
    list.push({ id: t.id, name: t.name, colour: t.colour, done: positions, lastDoneAt: d?.last || null })
    out.set(t.event_id, list)
  }
  return out
}

/** A clan's bingos, newest first, each with how many teams play and who leads (or won). */
export async function listClanBingo(clanId, limit = 20) {
  const { rows } = await pool.query('SELECT * FROM bingo_events WHERE clan_id = $1 AND status <> $3 ORDER BY starts_at DESC LIMIT $2', [clanId, limit, 'cancelled'])
  const states = await teamStates(rows.map((r) => r.id))
  return rows.map((r) => {
    const ranked = ranking(r.size, states.get(r.id) || [])
    const lead = r.status === 'scheduled' ? null : winnerOf(ranked)
    return { ...shapeEvent(r), teams: ranked.length, tilesTotal: r.size * r.size, leader: lead ? { name: lead.name, tiles: lead.tiles, blackout: lead.blackout } : null }
  })
}

/**
 * Bingos for the Clans page's Explore list, in the same lists as competitions (live: ending soonest; upcoming: starting soonest; completed: newest),
 * each shaped like an Explore entry with `isBingo` set. Public clans only. `limit` per list.
 */
export async function exploreBingos(limit = 12) {
  const head = `SELECT e.*, g.slug AS clan_slug, g.name AS clan_name FROM bingo_events e JOIN clans g ON g.id = e.clan_id WHERE g.visibility = 'public' AND e.status = $1`
  const [live, soon, done] = await Promise.all([
    pool.query(`${head} ORDER BY e.ends_at LIMIT $2`, ['running', limit]),
    pool.query(`${head} ORDER BY e.starts_at LIMIT $2`, ['scheduled', limit]),
    pool.query(`${head} ORDER BY e.finished_at DESC NULLS LAST LIMIT $2`, ['finished', limit]),
  ])
  const all = [...live.rows, ...soon.rows, ...done.rows]
  const states = await teamStates(all.map((r) => r.id))
  const entry = (r) => {
    const ranked = ranking(r.size, states.get(r.id) || [])
    const lead = r.status === 'scheduled' ? null : winnerOf(ranked)
    return {
      id: r.id,
      isBingo: true,
      title: r.title,
      label: 'Bingo',
      skill: '',
      metric: 'bingo',
      status: r.status,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      size: r.size,
      mode: r.mode,
      entrants: ranked.length,
      clan: { slug: r.clan_slug, name: r.clan_name },
      official: false,
      leader: lead ? { name: lead.name, tiles: lead.tiles, blackout: lead.blackout } : null,
    }
  }
  return { live: live.rows.map(entry), upcoming: soon.rows.map(entry), completed: done.rows.map(entry) }
}

/** One bingo with its board, teams, members, progress on every tile and the standing. Null when there is none. */
export async function getBingo(id) {
  const { rows } = await pool.query(
    `SELECT e.*, c.slug AS clan_slug, c.name AS clan_name FROM bingo_events e JOIN clans c ON c.id = e.clan_id WHERE e.id = $1`,
    [id],
  )
  const ev = rows[0]
  if (!ev) return null
  const [tiles, members, progress, states] = await Promise.all([
    pool.query('SELECT * FROM bingo_tiles WHERE event_id = $1 ORDER BY position', [id]),
    pool.query(
      `SELECT bm.team_id, bm.player_id, bm.baseline, p.username, p.display_name, bm.baseline IS NULL AS pending FROM bingo_team_members bm JOIN players p ON p.id = bm.player_id WHERE bm.event_id = $1 ORDER BY p.display_name`,
      [id],
    ),
    pool.query(`SELECT p.* FROM bingo_progress p JOIN bingo_tiles t ON t.id = p.tile_id WHERE t.event_id = $1`, [id]),
    teamStates([id]),
  ])
  const teamStatesList = states.get(id) || []
  const snaps = ev.status === 'scheduled' ? new Map() : await readings([...new Set(members.rows.map((m) => m.player_id))], ev.status === 'finished' ? ev.finished_at || ev.ends_at : null)
  const autoTiles = tiles.rows.filter((t) => ['activity', 'skill_xp', 'skill_level'].includes(t.kind))
  const ranked = ranking(ev.size, teamStatesList)
  const rankOf = new Map(ranked.map((r) => [r.id, r]))
  const tileRows = tiles.rows.map(shapeTile)
  const teams = teamStatesList.map((t) => {
    const mine = progress.rows.filter((p) => p.team_id === t.id)
    const byTile = {}
    for (const tile of tileRows) {
      if (tile.kind === 'free') {
        byTile[tile.id] = { progress: 1, goal: 1, done: true, doneAt: null, source: 'free', proof: '' }
        continue
      }
      const p = mine.find((x) => x.tile_id === tile.id)
      byTile[tile.id] = { progress: p ? Number(p.progress) : 0, goal: tile.kind === 'manual' ? 1 : goalOf(tile), done: Boolean(p?.done_at), doneAt: p?.done_at || null, source: p?.source || null, proof: p?.proof || '' }
    }
    const r = rankOf.get(t.id)
    return {
      id: t.id,
      name: t.name,
      colour: t.colour,
      members: members.rows.filter((m) => m.team_id === t.id).map((m) => ({ username: lower(m.username), displayName: m.display_name, pending: m.pending, stats: memberStats(autoTiles, m.baseline, snaps.get(m.player_id) || null) })),
      progress: byTile,
      tiles: r.tiles,
      lines: r.lines,
      blackout: r.blackout,
      rank: r.rank,
      lastDoneAt: r.lastDoneAt,
    }
  })
  teams.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
  return {
    event: { ...shapeEvent(ev), clan: { slug: ev.clan_slug, name: ev.clan_name } },
    tiles: tileRows,
    teams,
    winner: ev.status === 'finished' ? winnerOf(ranked) : null,
  }
}

// --- leaders' controls ----------------------------------------------------------------------------------------------------

async function eventOf(clan, eventId) {
  const { rows } = await pool.query('SELECT * FROM bingo_events WHERE id = $1 AND clan_id = $2', [eventId, clan.id])
  if (!rows[0]) throw err('That bingo does not exist.', 404)
  return rows[0]
}

/** Ticks a manual tile for a team. Only while the bingo is running. */
export async function tickTile(clan, user, eventId, tileId, teamId, proofText) {
  const ev = await eventOf(clan, eventId)
  if (ev.status !== 'running') throw err('Tiles can be ticked while the bingo is running.', 409)
  const proof = cleanProof(proofText)
  if (proof === null) throw err('A proof link has to be a normal https address.')
  const { rows: tile } = await pool.query('SELECT * FROM bingo_tiles WHERE id = $1 AND event_id = $2', [tileId, eventId])
  if (!tile[0]) throw err('That tile does not exist.', 404)
  if (tile[0].kind !== 'manual') throw err('Only a manual tile can be ticked by hand. The others count from the hiscores.', 409)
  const { rows: team } = await pool.query('SELECT * FROM bingo_teams WHERE id = $1 AND event_id = $2', [teamId, eventId])
  if (!team[0]) throw err('That team does not exist.', 404)
  const { rowCount } = await pool.query(
    `INSERT INTO bingo_progress (tile_id, team_id, progress, done_at, done_by, source, proof) VALUES ($1, $2, 1, now(), $3, 'manual', $4)
     ON CONFLICT (tile_id, team_id) DO NOTHING`,
    [tileId, teamId, user.id, proof],
  )
  if (rowCount) {
    await enqueueClanEvent(clan.id, 'bingo_tile', { id: ev.id, title: ev.title, team: team[0].name, tile: tile[0].note, kind: 'manual' }, `btile:${tileId}:${teamId}`).catch(() => {})
    await finishIfBlackout(ev)
  }
  return { ok: true }
}

/** Takes a manual tick back (a mistake). */
export async function untickTile(clan, eventId, tileId, teamId) {
  const ev = await eventOf(clan, eventId)
  if (ev.status !== 'running') throw err('Ticks can be undone while the bingo is running.', 409)
  await pool.query(`DELETE FROM bingo_progress WHERE tile_id = $1 AND team_id = $2 AND source = 'manual' AND tile_id IN (SELECT id FROM bingo_tiles WHERE event_id = $3)`, [tileId, teamId, eventId])
  return { ok: true }
}

/**
 * Puts a clan member on a team (or moves them), or takes them off with `teamId = null`. Only in a team bingo that has not ended. Someone added
 * once it is running starts from a fresh check, so only what they do from then on counts.
 */
export async function assignPlayer(clan, eventId, username, teamId) {
  const ev = await eventOf(clan, eventId)
  if (ev.mode !== 'team') throw err('Players are fixed in a solo bingo.', 409)
  if (!['scheduled', 'running'].includes(ev.status)) throw err('That bingo is over.', 409)
  const { rows: p } = await pool.query(
    `SELECT p.id FROM clan_members cm JOIN players p ON p.id = cm.player_id WHERE cm.clan_id = $1 AND lower(p.username) = $2`,
    [clan.id, lower(username)],
  )
  if (!p[0]) throw err('That player is not in this clan.', 404)
  if (teamId == null) {
    await pool.query('DELETE FROM bingo_team_members WHERE event_id = $1 AND player_id = $2', [eventId, p[0].id])
    return { ok: true }
  }
  const { rows: team } = await pool.query('SELECT id FROM bingo_teams WHERE id = $1 AND event_id = $2', [teamId, eventId])
  if (!team[0]) throw err('That team does not exist.', 404)
  await pool.query(
    `INSERT INTO bingo_team_members (event_id, team_id, player_id) VALUES ($1, $2, $3) ON CONFLICT (event_id, player_id) DO UPDATE SET team_id = EXCLUDED.team_id`,
    [eventId, teamId, p[0].id],
  )
  return { ok: true }
}

export async function cancelBingo(clan, eventId) {
  const ev = await eventOf(clan, eventId)
  if (!['scheduled', 'running'].includes(ev.status)) throw err('That bingo is already over.', 409)
  await pool.query(`UPDATE bingo_events SET status = 'cancelled', finished_at = now() WHERE id = $1 AND status IN ('scheduled', 'running')`, [eventId])
  return { ok: true }
}

// --- the job --------------------------------------------------------------------------------------------------------------

async function takeBaselines(ev, tiles, onlyIds = null) {
  const { rows } = await pool.query(
    `SELECT bm.player_id AS id, p.username FROM bingo_team_members bm JOIN players p ON p.id = bm.player_id WHERE bm.event_id = $1 AND bm.baseline IS NULL AND ($2::int[] IS NULL OR bm.player_id = ANY($2::int[])) ORDER BY bm.player_id`,
    [ev.id, onlyIds],
  )
  for (const m of rows) {
    if (await refreshPlayer(m)) {
      const snap = (await readings([m.id])).get(m.id)
      const baseline = baselineFrom(tiles, snap)
      if (baseline) await pool.query('UPDATE bingo_team_members SET baseline = $3, start_at = now() WHERE event_id = $1 AND player_id = $2 AND baseline IS NULL', [ev.id, m.id, JSON.stringify(baseline)])
    }
    await delay(BETWEEN_PLAYERS_MS)
  }
  return rows.length
}

const tilesOf = async (eventId) => (await pool.query('SELECT * FROM bingo_tiles WHERE event_id = $1 ORDER BY position', [eventId])).rows.map(shapeTile)

async function startDue() {
  const { rows } = await pool.query(`SELECT id FROM bingo_events WHERE status = 'scheduled' AND starts_at <= now() ORDER BY starts_at`)
  for (const { id } of rows) {
    // Claimed atomically, so two overlapping runs never start the same bingo.
    const { rows: claimed } = await pool.query(`UPDATE bingo_events SET status = 'running', started_at = now() WHERE id = $1 AND status = 'scheduled' RETURNING *`, [id])
    const ev = claimed[0]
    if (!ev) continue
    const n = await takeBaselines(ev, await tilesOf(id))
    console.log(`[bingo] started "${ev.title}" with ${n} players`)
    await enqueueClanEvent(ev.clan_id, 'bingo_started', { id: ev.id, title: ev.title, mode: ev.mode, size: ev.size, endsAt: ev.ends_at }, `bstart:${ev.id}`).catch(() => {})
  }
}

/** Gives a starting reading to anyone in a running bingo who has none (added late, or the first check failed), a few at a time. */
async function fillMissingBaselines(limit = 15) {
  const { rows } = await pool.query(
    `SELECT DISTINCT e.id FROM bingo_events e JOIN bingo_team_members bm ON bm.event_id = e.id WHERE e.status = 'running' AND bm.baseline IS NULL ORDER BY e.id LIMIT 5`,
  )
  let left = limit
  for (const { id } of rows) {
    if (left <= 0) break
    const { rows: evs } = await pool.query('SELECT * FROM bingo_events WHERE id = $1', [id])
    const tiles = await tilesOf(id)
    const { rows: ids } = await pool.query('SELECT player_id FROM bingo_team_members WHERE event_id = $1 AND baseline IS NULL ORDER BY player_id LIMIT $2', [id, left])
    if (!ids.length) continue
    left -= await takeBaselines(evs[0], tiles, ids.map((r) => r.player_id))
  }
}

/**
 * Counts every auto tile for a running bingo from the newest readings and saves the progress. Returns the tiles that just became done, as
 * [{ tileId, teamId }]. A tile that is done stays done even if the numbers later look lower.
 */
export async function scoreEvent(ev) {
  const [tiles, teams, members, existing] = await Promise.all([
    tilesOf(ev.id),
    pool.query('SELECT id, name FROM bingo_teams WHERE event_id = $1', [ev.id]),
    pool.query('SELECT team_id, player_id, baseline FROM bingo_team_members WHERE event_id = $1', [ev.id]),
    pool.query('SELECT p.* FROM bingo_progress p JOIN bingo_tiles t ON t.id = p.tile_id WHERE t.event_id = $1', [ev.id]),
  ])
  const snaps = await readings([...new Set(members.rows.map((m) => m.player_id))])
  const had = new Map(existing.rows.map((r) => [`${r.tile_id}:${r.team_id}`, r]))
  const fresh = []
  for (const team of teams.rows) {
    const mine = members.rows.filter((m) => m.team_id === team.id).map((m) => ({ baseline: m.baseline, snap: snaps.get(m.player_id) || null }))
    for (const tile of tiles) {
      if (tile.kind === 'manual' || tile.kind === 'free') continue
      const { progress, done } = teamProgress(tile, mine)
      const prev = had.get(`${tile.id}:${team.id}`)
      if (prev && Number(prev.progress) === progress && (prev.done_at != null || !done)) continue
      if (progress === 0 && !prev) continue
      await pool.query(
        `INSERT INTO bingo_progress (tile_id, team_id, progress, done_at) VALUES ($1, $2, $3, CASE WHEN $4 THEN now() END)
         ON CONFLICT (tile_id, team_id) DO UPDATE SET progress = EXCLUDED.progress, done_at = COALESCE(bingo_progress.done_at, EXCLUDED.done_at)
         WHERE bingo_progress.source = 'auto'`,
        [tile.id, team.id, progress, done],
      )
      if (done && !prev?.done_at) fresh.push({ tileId: tile.id, teamId: team.id })
    }
  }
  for (const f of fresh) {
    const tile = tiles.find((t) => t.id === f.tileId)
    const team = teams.rows.find((t) => t.id === f.teamId)
    await enqueueClanEvent(ev.clan_id, 'bingo_tile', { id: ev.id, title: ev.title, team: team.name, tile: describeTile(tile), kind: tile.kind }, `btile:${f.tileId}:${f.teamId}`).catch(() => {})
  }
  return fresh
}

/** Freezes the ranking and ends the bingo. Safe to call twice. */
async function finishEvent(ev) {
  const states = await teamStates([ev.id])
  const ranked = ranking(ev.size, states.get(ev.id) || [])
  const { rowCount } = await pool.query(`UPDATE bingo_events SET status = 'finished', finished_at = now(), results = $2 WHERE id = $1 AND status = 'running'`, [ev.id, JSON.stringify(ranked)])
  if (rowCount) {
    console.log(`[bingo] finished "${ev.title}": ${ranked.length} teams`)
    const winner = winnerOf(ranked)
    await enqueueClanEvent(
      ev.clan_id,
      'bingo_finished',
      { id: ev.id, title: ev.title, size: ev.size, results: ranked.slice(0, 5).map((r) => ({ rank: r.rank, name: r.name, tiles: r.tiles, blackout: r.blackout })), winner: winner ? { name: winner.name, tiles: winner.tiles, blackout: winner.blackout } : null },
      `bend:${ev.id}`,
    ).catch(() => {})
  }
  return Boolean(rowCount)
}

/** A team that has completed the whole board ends the bingo at once. */
async function finishIfBlackout(ev) {
  const states = (await teamStates([ev.id])).get(ev.id) || []
  if (states.some((t) => t.done.size === ev.size * ev.size)) await finishEvent(ev)
}

async function scoreRunning() {
  const { rows } = await pool.query(`SELECT * FROM bingo_events WHERE status = 'running' AND ends_at > now() ORDER BY id`)
  for (const ev of rows) {
    await scoreEvent(ev)
    await finishIfBlackout(ev)
  }
}

async function finalizeDue() {
  const { rows } = await pool.query(`SELECT * FROM bingo_events WHERE status = 'running' AND ends_at <= now() ORDER BY ends_at`)
  for (const ev of rows) {
    // A last fresh check for everyone, so what they did right up to the end counts. If the hiscores cannot be reached the newest numbers on hand do.
    const { rows: ms } = await pool.query('SELECT bm.player_id AS id, p.username FROM bingo_team_members bm JOIN players p ON p.id = bm.player_id WHERE bm.event_id = $1', [ev.id])
    const late = Date.now() > new Date(ev.ends_at).getTime() + FINALIZE_DEADLINE_MS
    for (const m of ms) {
      if (!late) await refreshPlayer(m)
      await delay(late ? 0 : BETWEEN_PLAYERS_MS)
    }
    await scoreEvent(ev)
    await finishEvent(ev)
  }
}

const LOCK_KEY = 872_431_003
let running = false
let passes = 0

/** One pass: start what is due, give late players their starting numbers, count tiles every fifth pass, finish what is over. Safe to call at any time. */
export async function bingoTick() {
  if (running) return { skipped: true }
  running = true
  const lock = await pool.connect()
  try {
    const { rows } = await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])
    if (!rows[0].ok) return { skipped: true }
    await startDue()
    await fillMissingBaselines()
    if (passes++ % 5 === 0) await scoreRunning()
    await finalizeDue()
    return { skipped: false }
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {})
    lock.release()
    running = false
  }
}

