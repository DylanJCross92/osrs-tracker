import { startOfGameDay } from '@/utils/gameDay'
import { gameImage } from '@/utils/gameImage'

// Mirrors server/src/services/osrsHiscores.service.js's SKILL_NAMES.
export const SKILL_NAMES = [
  'Attack',
  'Defence',
  'Strength',
  'Hitpoints',
  'Ranged',
  'Prayer',
  'Magic',
  'Cooking',
  'Woodcutting',
  'Fletching',
  'Fishing',
  'Firemaking',
  'Crafting',
  'Smithing',
  'Mining',
  'Herblore',
  'Agility',
  'Thieving',
  'Slayer',
  'Farming',
  'Runecraft',
  'Hunter',
  'Construction',
  'Sailing',
]

// Same 24 skills, reordered to match the in-game skills panel's 3-column
// layout (read left-to-right, top-to-bottom), "Overall" isn't a tile there
// either, it's the total shown separately, so it's left out here too.
// Sailing is tacked on at the end, same as it appears in-game.
export const SKILL_GRID_ORDER = [
  'Attack', 'Hitpoints', 'Mining',
  'Strength', 'Agility', 'Smithing',
  'Defence', 'Herblore', 'Fishing',
  'Ranged', 'Thieving', 'Cooking',
  'Prayer', 'Crafting', 'Firemaking',
  'Magic', 'Fletching', 'Woodcutting',
  'Runecraft', 'Slayer', 'Farming',
  'Construction', 'Hunter', 'Sailing',
]

// File names (under public/icons/skills/) for the real skill icons used on
// the official hiscores page, keyed by skill name.
export const SKILL_ICON_FILES = {
  Overall: 'overall',
  Attack: 'attack',
  Defence: 'defence',
  Strength: 'strength',
  Hitpoints: 'hitpoints',
  Ranged: 'ranged',
  Prayer: 'prayer',
  Magic: 'magic',
  Cooking: 'cooking',
  Woodcutting: 'woodcutting',
  Fletching: 'fletching',
  Fishing: 'fishing',
  Firemaking: 'firemaking',
  Crafting: 'crafting',
  Smithing: 'smithing',
  Mining: 'mining',
  Herblore: 'herblore',
  Agility: 'agility',
  Thieving: 'thieving',
  Slayer: 'slayer',
  Farming: 'farming',
  Runecraft: 'runecraft',
  Hunter: 'hunter',
  Construction: 'construction',
  Sailing: 'sailing',
}

export function skillIconSrc(skill) {
  return `/icons/skills/${SKILL_ICON_FILES[skill]}.gif`
}

/** The skill's picture for where it is shown 40 pixels across or more: the wiki's 50-pixel icon, not the 16-pixel one (Overall and Sailing have none). */
export function skillIconLarge(skill) {
  return skill !== 'Overall' && skill !== 'Sailing' && SKILL_ICON_FILES[skill] ? gameImage('wiki', `${skill}_icon_(detail).png`) : skillIconSrc(skill)
}

/** 3_746_000_000 -> "3.75B", 4_200_000 -> "4.2M", 12_000 -> "12K", 850 -> "850". Trailing zeros are dropped; a value that rounds up to the next unit uses it. */
export function formatXp(xp) {
  const n = Number(xp) || 0
  const abs = Math.abs(n)
  const trim = (v, digits) => parseFloat(v.toFixed(digits))
  if (abs >= 1_000_000_000) return `${trim(n / 1_000_000_000, 2)}B`
  if (abs >= 1_000_000) {
    const v = trim(n / 1_000_000, abs >= 10_000_000 ? 1 : 2)
    return Math.abs(v) >= 1000 ? `${trim(n / 1_000_000_000, 2)}B` : `${v}M`
  }
  if (abs >= 1_000) {
    const v = trim(n / 1_000, 1)
    return Math.abs(v) >= 1000 ? `${trim(n / 1_000_000, 2)}M` : `${v}K`
  }
  return String(n)
}

/** Same compacting as formatXp, but with an explicit +/- sign for a gain/loss delta. */
export function formatSignedXp(xp) {
  const n = Number(xp) || 0
  if (n === 0) return '0'
  return `${n > 0 ? '+' : '-'}${formatXp(Math.abs(n))}`
}

export function xpForSkill(snapshot, skill) {
  if (skill === 'Overall') return snapshot.overallXp
  return snapshot.skills?.[skill]?.xp ?? 0
}

export function levelForSkill(snapshot, skill) {
  if (skill === 'Overall') return snapshot.overallLevel
  return snapshot.skills?.[skill]?.level ?? 1
}

export function rankForSkill(snapshot, skill) {
  if (skill === 'Overall') return snapshot.overallRank
  return snapshot.skills?.[skill]?.rank ?? null
}

const PERIODS = {
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
}

/**
 * Baseline snapshot for a window: the player's state when it began, the newest snapshot from before it,
 * or the very first snapshot if the player hasn't been tracked that long. Snapshots are only saved when
 * xp changes, so the newest earlier one is still the current state at that moment. Callers should pass
 * only snapshots TickGains tracked itself: sparse imported history (months apart) is not a valid window
 * start. "day" runs from 6:00 AM Eastern to the next 6:00 AM Eastern; "week" is the last 7 game days and "month" the last 30 (each starting at a 6 AM edge).
 */
function baselineSnapshot(snapshots, period) {
  if (period === 'all') return snapshots[0]
  // "week" is the last 7 game days (it starts at a 6 AM edge, like the profile's This week and the server's weekly gains).
  const cutoff = period === 'day' ? startOfGameDay() : period === 'week' ? startOfGameDay(Date.now() - 6 * 86_400_000) : period === 'month' ? startOfGameDay(Date.now() - 29 * 86_400_000) : Date.now() - PERIODS[period]
  let baseline = snapshots[0]
  for (const s of snapshots) {
    if (new Date(s.capturedAt).getTime() < cutoff) baseline = s
    else break
  }
  // A snapshot inside the window that came back from a gap in tracking (gapFrom): what was gained meanwhile is not gained in this window, so it is measured
  // from the moment the player was back.
  for (let i = snapshots.length - 1; i >= 0; i--) {
    const t = new Date(snapshots[i].capturedAt).getTime()
    if (t < cutoff) break
    if (snapshots[i].gapFrom) return t > new Date(baseline.capturedAt).getTime() ? snapshots[i] : baseline
  }
  return baseline
}

/** Change in some per-snapshot stat over a trailing window. */
function gainBetween(snapshots, skill, period, accessor) {
  if (!snapshots.length) return 0
  const latest = snapshots[snapshots.length - 1]
  return accessor(latest, skill) - accessor(baselineSnapshot(snapshots, period), skill)
}

/** XP gained over a trailing window. */
export function xpGain(snapshots, skill, period) {
  return gainBetween(snapshots, skill, period, xpForSkill)
}

/** Levels gained over a trailing window. */
export function levelGain(snapshots, skill, period) {
  return gainBetween(snapshots, skill, period, levelForSkill)
}

/**
 * Leaderboard positions climbed over a trailing window, a lower rank
 * number is better, so this is baseline rank minus latest rank. Null if
 * either end is unranked, since rank movement isn't meaningful without
 * both points.
 */
export function rankGain(snapshots, skill, period) {
  if (!snapshots.length) return null
  const latest = snapshots[snapshots.length - 1]
  const latestRank = rankForSkill(latest, skill)
  if (latestRank == null) return null
  const baselineRank = rankForSkill(baselineSnapshot(snapshots, period), skill)
  if (baselineRank == null) return null
  return baselineRank - latestRank
}
