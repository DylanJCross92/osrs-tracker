import { plain } from './clans.js'
import { formatXp } from './format.js'
import { gainUnit, isRaceableActivity, metricValue } from './competitions.js'

// Clan bingo, the parts that need no database: checking what a leader sends, counting a team's progress on a tile from hiscores numbers, rows and
// columns, and the final ranking. The service reads and writes; the job asks the hiscores.
export const SIZE_MIN = 3
export const SIZE_MAX = 7
export const TITLE_MAX = 60
export const TEAM_NAME_MAX = 24
export const NOTE_MAX = 80
export const MAX_TEAMS = 20
export const MAX_SOLO_PLAYERS = 100
export const MAX_ACTIVE_BINGOS = 3
export const MIN_HOURS = 1
export const MAX_DAYS = 60
export const MAX_AHEAD_DAYS = 90
const HOUR = 3_600_000
const DAY = 24 * HOUR

export const TILE_KINDS = ['activity', 'skill_xp', 'skill_level', 'manual']
export const TEAM_COLOURS = ['#e0b84a', '#5aa9e6', '#e8605d', '#6cc17b', '#b48be0', '#f08c3a', '#4ec9c0', '#e07aa6', '#9aa5b1', '#c7d65a', '#7a8cf0', '#d98c6a']
const MAX_ACTIVITY_TARGET = 100_000
const MAX_XP_TARGET = 200_000_000

/** The tile in the middle of an odd board, which can be a free square. */
export const centreOf = (size) => (size % 2 === 1 ? (size * size - 1) / 2 : -1)

/**
 * Checks one tile a leader sent: { kind, name?, target?, note? }. Returns { ok, tile } with exactly the stored fields, or { ok: false, error }.
 * `activityNames` (when given) is the list of activities the site has seen scores in, so a made-up boss is refused.
 */
export function cleanTile(raw, skillNames, activityNames = null) {
  const kind = raw?.kind
  if (!TILE_KINDS.includes(kind)) return { ok: false, error: 'Every tile needs a type.' }
  if (kind === 'manual') {
    const note = plain(raw?.note, NOTE_MAX)
    if (note.length < 2) return { ok: false, error: 'Say what a manual tile is for, like "Get a Zulrah pet".' }
    return { ok: true, tile: { kind, name: '', target: 0, note } }
  }
  const name = typeof raw?.name === 'string' ? raw.name.trim() : ''
  const target = Math.floor(Number(raw?.target))
  if (kind === 'activity') {
    if (!isRaceableActivity(name) || (activityNames && !activityNames.includes(name))) return { ok: false, error: 'Choose a boss or activity from the list.' }
    if (!Number.isFinite(target) || target < 1 || target > MAX_ACTIVITY_TARGET) return { ok: false, error: `A kill or score target is between 1 and ${MAX_ACTIVITY_TARGET.toLocaleString('en-US')}.` }
    return { ok: true, tile: { kind, name, target, note: '' } }
  }
  if (!skillNames.includes(name) || name === 'Overall') return { ok: false, error: 'Choose a skill.' }
  if (kind === 'skill_xp') {
    if (!Number.isFinite(target) || target < 1 || target > MAX_XP_TARGET) return { ok: false, error: 'The XP target is between 1 and 200,000,000.' }
    return { ok: true, tile: { kind, name, target, note: '' } }
  }
  if (!Number.isFinite(target) || target < 2 || target > 99) return { ok: false, error: 'The level to reach is between 2 and 99.' }
  return { ok: true, tile: { kind, name, target, note: '' } }
}

/**
 * Checks a whole new event. Returns { ok, value: { title, mode, size, startsAt, endsAt, tiles, teams, players } } or { ok: false, error }.
 * tiles has size*size entries in board order, the centre being { kind: 'free' } when `freeCentre` is on and the board is odd. For a team event,
 * `teams` is [{ name, players: [usernames] }]; for a solo one, `players` optionally narrows who plays (null = the whole clan).
 */
export function cleanBingoInput(body, skillNames, now = new Date(), activityNames = null) {
  const title = plain(body?.title, TITLE_MAX)
  if (title.length < 3) return { ok: false, error: 'Give the bingo a title of at least 3 characters.' }
  const mode = body?.mode
  if (mode !== 'team' && mode !== 'solo') return { ok: false, error: 'Choose teams or solo.' }
  const size = Math.floor(Number(body?.size))
  if (!Number.isInteger(size) || size < SIZE_MIN || size > SIZE_MAX) return { ok: false, error: `The board is between ${SIZE_MIN}x${SIZE_MIN} and ${SIZE_MAX}x${SIZE_MAX}.` }
  const centre = body?.freeCentre && centreOf(size) >= 0 ? centreOf(size) : -1

  if (typeof body?.startsAt !== 'string' || typeof body?.endsAt !== 'string') return { ok: false, error: 'Choose a start and an end time.' }
  let startsAt = new Date(body.startsAt)
  const endsAt = new Date(body.endsAt)
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return { ok: false, error: 'Those times were not understood.' }
  if (startsAt.getTime() < now.getTime() - 5 * 60_000) return { ok: false, error: 'The start has already passed. Pick a time from now on.' }
  if (startsAt < now) startsAt = new Date(now)
  if (startsAt.getTime() > now.getTime() + MAX_AHEAD_DAYS * DAY) return { ok: false, error: `Start within the next ${MAX_AHEAD_DAYS} days.` }
  if (endsAt.getTime() - startsAt.getTime() < MIN_HOURS * HOUR) return { ok: false, error: `A bingo has to run for at least ${MIN_HOURS} hour.` }
  if (endsAt.getTime() - startsAt.getTime() > MAX_DAYS * DAY) return { ok: false, error: `A bingo can run for at most ${MAX_DAYS} days.` }

  const raw = Array.isArray(body?.tiles) ? body.tiles : []
  if (raw.length !== size * size) return { ok: false, error: `A ${size}x${size} board needs ${size * size} tiles.` }
  const tiles = []
  const seen = new Set()
  for (let i = 0; i < raw.length; i++) {
    if (i === centre) {
      tiles.push({ kind: 'free', name: '', target: 0, note: '' })
      continue
    }
    const t = cleanTile(raw[i], skillNames, activityNames)
    if (!t.ok) return { ok: false, error: `Tile ${i + 1}: ${t.error}` }
    // The same goal twice would be two tiles that complete together.
    const key = `${t.tile.kind}|${t.tile.name}|${t.tile.target}|${t.tile.note.toLowerCase()}`
    if (seen.has(key)) return { ok: false, error: `Tile ${i + 1} repeats an earlier tile.` }
    seen.add(key)
    tiles.push(t.tile)
  }

  if (mode === 'solo') {
    const players = Array.isArray(body?.players) ? [...new Set(body.players.filter((p) => typeof p === 'string').map((p) => p.trim().toLowerCase()).filter(Boolean))] : null
    if (players && players.length < 2) return { ok: false, error: 'Pick at least two players for a solo bingo.' }
    if (players && players.length > MAX_SOLO_PLAYERS) return { ok: false, error: `A solo bingo has up to ${MAX_SOLO_PLAYERS} players.` }
    return { ok: true, value: { title, mode, size, startsAt, endsAt, tiles, teams: [], players } }
  }

  const rawTeams = Array.isArray(body?.teams) ? body.teams : []
  if (rawTeams.length < 2) return { ok: false, error: 'A team bingo needs at least two teams.' }
  if (rawTeams.length > MAX_TEAMS) return { ok: false, error: `Up to ${MAX_TEAMS} teams.` }
  const names = new Set()
  const placed = new Set()
  const teams = []
  for (const t of rawTeams) {
    const name = plain(t?.name, TEAM_NAME_MAX)
    if (name.length < 2) return { ok: false, error: 'Every team needs a name of at least 2 characters.' }
    if (names.has(name.toLowerCase())) return { ok: false, error: `Two teams are called "${name}".` }
    names.add(name.toLowerCase())
    const players = [...new Set((Array.isArray(t?.players) ? t.players : []).filter((p) => typeof p === 'string').map((p) => p.trim().toLowerCase()).filter(Boolean))]
    if (!players.length) return { ok: false, error: `Team "${name}" has no players.` }
    for (const p of players) {
      if (placed.has(p)) return { ok: false, error: `${p} is on more than one team.` }
      placed.add(p)
    }
    teams.push({ name, players })
  }
  return { ok: true, value: { title, mode, size, startsAt, endsAt, tiles, teams, players: null } }
}

// --- counting -------------------------------------------------------------------------------------------------------------

/** The names a board needs numbers for: { skills: [...], activities: [...] }. */
export function boardNeeds(tiles) {
  const skills = new Set()
  const activities = new Set()
  for (const t of tiles) {
    if (t.kind === 'skill_xp' || t.kind === 'skill_level') skills.add(t.name)
    if (t.kind === 'activity') activities.add(t.name)
  }
  return { skills: [...skills], activities: [...activities] }
}

/**
 * What to remember about a player at their start: only the numbers the board uses. `snap` is { skills: { Mining: { xp, level } }, activities: { Zulrah:
 * [score, rank] } } (a missing activity is a score of 0). Null when there is no snapshot.
 */
export function baselineFrom(tiles, snap) {
  if (!snap) return null
  const need = boardNeeds(tiles)
  const out = { skills: {}, levels: {}, activities: {} }
  for (const s of need.skills) {
    out.skills[s] = metricValue('skill_xp', s, snap) ?? 0
    out.levels[s] = Math.max(1, Number(snap.skills?.[s]?.level) || 1)
  }
  for (const a of need.activities) out.activities[a] = metricValue('activity', a, snap) ?? 0
  return out
}

/** How much one member has added toward a tile since their baseline: kills or score, XP, or 1 when they have newly reached the level. Null when it cannot be told. */
export function memberContribution(tile, baseline, snap) {
  if (!baseline || !snap) return null
  if (tile.kind === 'activity') {
    const start = baseline.activities?.[tile.name]
    const now = metricValue('activity', tile.name, snap)
    return start == null || now == null ? null : Math.max(0, now - start)
  }
  if (tile.kind === 'skill_xp') {
    const start = baseline.skills?.[tile.name]
    const now = metricValue('skill_xp', tile.name, snap)
    return start == null || now == null ? null : Math.max(0, now - start)
  }
  if (tile.kind === 'skill_level') {
    const start = Number(baseline.levels?.[tile.name])
    const now = Number(snap.skills?.[tile.name]?.level)
    if (!Number.isFinite(start) || !Number.isFinite(now)) return null
    return now >= tile.target && start < tile.target ? 1 : 0
  }
  return null
}

/**
 * What one player has added toward a board since their starting numbers: `gains` by tile id (only the tiles they moved), and three headline totals
 * for a leaderboard: skill XP (each skill once, even when it is on the board twice), kills and clues (each activity once), and levels reached.
 * Null when we cannot tell yet (no starting numbers or no reading).
 */
export function memberStats(tiles, baseline, snap) {
  if (!baseline || !snap) return null
  const gains = {}
  const xp = {}
  const kills = {}
  let levels = 0
  for (const t of tiles) {
    if (t.kind !== 'activity' && t.kind !== 'skill_xp' && t.kind !== 'skill_level') continue
    const v = memberContribution(t, baseline, snap) ?? 0
    if (!v) continue
    gains[t.id] = v
    if (t.kind === 'skill_xp') xp[t.name] = Math.max(xp[t.name] || 0, v)
    else if (t.kind === 'activity') kills[t.name] = Math.max(kills[t.name] || 0, v)
    else levels += v
  }
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)
  return { gains, xp: sum(xp), kills: sum(kills), levels }
}

/** A tile in words, for Discord and the like: "25 Zulrah kills", "500K Mining XP", "Reach 90 Slayer", or what a manual tile says. */
export function describeTile(t) {
  if (t.kind === 'manual') return t.note
  if (t.kind === 'skill_level') return `Reach ${t.target} ${t.name}`
  if (t.kind === 'skill_xp') return `${formatXp(t.target)} ${t.name} XP`
  if (t.kind === 'free') return 'Free square'
  return `${formatXp(t.target)} ${t.name} ${gainUnit({ metric: 'activity', skill: t.name }, t.target)}`
}

/** What counts as done for a tile: its target, or 1 for a level (reached or not). */
export const goalOf = (tile) => (tile.kind === 'skill_level' ? 1 : Number(tile.target))

/** A team's progress on an auto tile from its members ([{ baseline, snap }]): { progress, goal, done }. Teammates add up. */
export function teamProgress(tile, members) {
  let total = 0
  for (const m of members) total += memberContribution(tile, m.baseline, m.snap) ?? 0
  const goal = goalOf(tile)
  return { progress: total, goal, done: total >= goal }
}

/** How many complete rows, columns and the two diagonals there are. `done` is a Set of tile positions. */
export function completedLines(size, done) {
  const has = (r, c) => done.has(r * size + c)
  let n = 0
  for (let i = 0; i < size; i++) {
    if (Array.from({ length: size }, (_, c) => has(i, c)).every(Boolean)) n++
    if (Array.from({ length: size }, (_, r) => has(r, i)).every(Boolean)) n++
  }
  if (Array.from({ length: size }, (_, i) => has(i, i)).every(Boolean)) n++
  if (Array.from({ length: size }, (_, i) => has(i, size - 1 - i)).every(Boolean)) n++
  return n
}

/**
 * Ranks teams: a full board first (the earliest to finish it), then the most tiles, then whoever finished their latest tile first. Ties share a
 * rank. `teams`: [{ id, name, done: Set of positions, lastDoneAt }]; `size` is the board's side. Returns rows with rank, tiles, lines, blackout.
 */
export function ranking(size, teams) {
  const rows = teams.map((t) => ({
    id: t.id,
    name: t.name,
    tiles: t.done.size,
    lines: completedLines(size, t.done),
    blackout: t.done.size === size * size,
    lastDoneAt: t.lastDoneAt ? new Date(t.lastDoneAt).toISOString() : null,
  }))
  const time = (r) => (r.lastDoneAt ? new Date(r.lastDoneAt).getTime() : Infinity)
  rows.sort((a, b) => Number(b.blackout) - Number(a.blackout) || b.tiles - a.tiles || time(a) - time(b) || a.name.localeCompare(b.name))
  let rank = 0
  rows.forEach((r, i) => {
    const prev = rows[i - 1]
    if (!prev || prev.tiles !== r.tiles || prev.blackout !== r.blackout || prev.lastDoneAt !== r.lastDoneAt) rank = i + 1
    r.rank = rank
  })
  return rows
}

/** The winner of a finished ranking, or null when nobody completed a tile. */
export const winnerOf = (rows) => (rows[0] && rows[0].tiles > 0 ? rows[0] : null)

/** A proof link a leader attaches to a manual tick: '' for none, the cleaned address, or null when it is not a normal web link. */
export function cleanProof(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return ''
  if (text.length > 300) return null
  try {
    const u = new URL(text)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

/** Splits `players` into `count` teams of near-equal size, strongest first dealt round the table so levels balance. `players`: [{ id, level }]. */
export function balancedSplit(players, count) {
  const sorted = [...players].sort((a, b) => (b.level || 0) - (a.level || 0))
  const teams = Array.from({ length: count }, () => [])
  sorted.forEach((p, i) => {
    const round = Math.floor(i / count)
    const pos = i % count
    teams[round % 2 === 0 ? pos : count - 1 - pos].push(p)
  })
  return teams
}
