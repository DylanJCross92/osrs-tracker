import { activityIcon, activityLabel, isBoss, isClue } from '@/utils/hiscoreActivities'
import { WEEKLY_BOSSES, joinLocal } from '@/utils/competitionForm'
import { SKILL_NAMES, formatXp, skillIconSrc } from '@/utils/osrsSkills'

// Building a bingo board in the browser, and putting a tile into words. The server checks everything again (server/src/utils/bingo.js).
export const BOARD_SIZES = [3, 4, 5, 6, 7]
export const KINDS = [
  { key: 'activity', label: 'Boss or clue kills', short: 'Kills' },
  { key: 'skill_xp', label: 'Skill XP', short: 'Skill XP' },
  { key: 'skill_level', label: 'Reach a level', short: 'Level' },
  { key: 'manual', label: 'Manual', short: 'Manual' },
]
export const SKILLS = SKILL_NAMES.filter((s) => s !== 'Overall')
// What a new tile of each kind starts with.
export const DEFAULT_TARGET = { activity: 10, skill_xp: 500_000, skill_level: 90 }
export const centreOf = (size) => (size % 2 === 1 ? (size * size - 1) / 2 : -1)
// In the order of the colours the server hands out (server/src/utils/bingo.js TEAM_COLOURS), so a team's name matches its dot.
export const TEAM_COLOURS = ['#e0b84a', '#5aa9e6', '#e8605d', '#6cc17b', '#b48be0', '#f08c3a', '#4ec9c0', '#e07aa6', '#9aa5b1', '#c7d65a', '#7a8cf0', '#d98c6a']
const TEAM_NAMES = ['Gold', 'Blue', 'Red', 'Green', 'Purple', 'Orange', 'Teal', 'Pink', 'Grey', 'Lime', 'Indigo', 'Rust']
export const teamName = (i) => (i < TEAM_NAMES.length ? `${TEAM_NAMES[i]} team` : `Team ${i + 1}`)

export const blankTile = () => ({ kind: 'manual', name: '', target: '', note: '' })
export const blankBoard = (size) => Array.from({ length: size * size }, blankTile)

/** A tile in words: "25 Zulrah kills", "500K Mining XP", "Reach 90 Slayer", or what a manual tile says. */
export function tileTitle(t) {
  if (t.kind === 'free') return 'Free square'
  if (t.kind === 'manual') return t.note || ''
  const target = Number(t.target)
  if (t.kind === 'skill_level') return t.name ? `Reach ${target || ''} ${t.name}`.replace('  ', ' ').trim() : ''
  if (t.kind === 'skill_xp') return t.name ? `${formatXp(target || 0)} ${t.name} XP` : ''
  if (!t.name) return ''
  const count = target.toLocaleString('en-US')
  if (isClue(t.name)) return `${count} ${activityLabel(t.name).toLowerCase()}`
  return isBoss(t.name) ? `${count} ${t.name} ${target === 1 ? 'kill' : 'kills'}` : `${count} ${activityLabel(t.name)}`
}

/** The picture for a tile, or null (manual and free squares have none). */
export function tileIcon(t) {
  if (t.kind === 'activity' && t.name) return activityIcon(t.name)
  if ((t.kind === 'skill_xp' || t.kind === 'skill_level') && t.name) return skillIconSrc(t.name)
  return null
}

/** Whether a tile in the editor has everything it needs. */
export function tileReady(t) {
  if (t.kind === 'manual') return String(t.note || '').trim().length >= 2
  if (!t.name) return false
  const n = Number(t.target)
  return Number.isFinite(n) && n >= (t.kind === 'skill_level' ? 2 : 1)
}

/** A varied board to start from: mostly boss and skill goals with a few manual ones. `rand` is Math.random unless a test passes its own. */
export function randomBoard(size, rand = Math.random) {
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const total = size * size
  const usedKeys = new Set()
  const tiles = []
  const manual = ['Get a pet', 'Complete a quest', 'Get a unique drop', 'Buy a Max cape', 'Get a clue scroll reward', 'Finish a diary', 'Get a Dragon item', 'Get a pet from a skill']
  let guard = 0
  while (tiles.length < total && guard++ < 500) {
    const roll = rand()
    let t
    if (roll < 0.4) t = { kind: 'activity', name: pick(WEEKLY_BOSSES), target: pick([5, 10, 15, 25, 50]), note: '' }
    else if (roll < 0.7) t = { kind: 'skill_xp', name: pick(SKILLS), target: pick([100_000, 250_000, 500_000, 1_000_000]), note: '' }
    else if (roll < 0.85) t = { kind: 'skill_level', name: pick(SKILLS), target: pick([80, 85, 90, 95]), note: '' }
    else t = { kind: 'manual', name: '', target: '', note: pick(manual) }
    const key = `${t.kind}|${t.name}|${t.target}|${t.note}`
    if (usedKeys.has(key)) continue
    usedKeys.add(key)
    tiles.push(t)
  }
  while (tiles.length < total) tiles.push({ kind: 'manual', name: '', target: '', note: `Do something ${tiles.length + 1}` })
  return tiles
}

/** Deals players into `count` teams of near-equal size and strength (strongest first, snaking back and forth). `players`: [{ username, level }]. */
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

/**
 * Turns the form into the request body. form: { title, mode, size, freeCentre, tiles, teams: [{ name, players: [usernames] }], startDate, startTime, endDate, endTime }.
 * Returns { ok: true, body } or { ok: false, error }.
 */
export function buildBingoBody(form) {
  const title = String(form.title || '').replace(/\s+/g, ' ').trim()
  if (title.length < 3) return { ok: false, error: 'Give the bingo a title of at least 3 characters.' }
  const centre = form.freeCentre ? centreOf(form.size) : -1
  const tiles = []
  for (let i = 0; i < form.size * form.size; i++) {
    const t = form.tiles[i]
    if (i === centre) {
      tiles.push({ kind: 'free' })
      continue
    }
    if (!t || !tileReady(t)) return { ok: false, error: `Tile ${i + 1} is not finished yet.` }
    tiles.push(t.kind === 'manual' ? { kind: 'manual', note: String(t.note).trim() } : { kind: t.kind, name: t.name, target: Number(t.target) })
  }
  const startsAt = joinLocal(form.startDate, form.startTime)
  const endsAt = joinLocal(form.endDate, form.endTime)
  if (!startsAt) return { ok: false, error: 'Choose the start date and time.' }
  if (!endsAt) return { ok: false, error: 'Choose the end date and time.' }
  if (endsAt <= startsAt) return { ok: false, error: 'The end has to come after the start.' }
  const body = { title, mode: form.mode, size: form.size, freeCentre: Boolean(form.freeCentre), tiles, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }
  if (form.mode === 'team') {
    const teams = form.teams.filter((t) => t.players.length)
    if (teams.length < 2) return { ok: false, error: 'Put players on at least two teams.' }
    body.teams = teams.map((t) => ({ name: t.name.trim(), players: t.players }))
  }
  return { ok: true, body }
}

/** "12 / 25" for a tile's progress, with the big numbers shortened. */
export function progressText(p) {
  if (!p) return ''
  const n = (v) => (v >= 10_000 ? formatXp(v) : String(v))
  return `${n(Math.min(p.progress, p.goal))} / ${n(p.goal)}`
}
