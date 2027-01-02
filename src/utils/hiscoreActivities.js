import { ACTIVITY_ART } from '@/data/activityArt'
import { gameImage } from '@/utils/gameImage'
import { artWidth } from '@/utils/geFormat'

// How the hiscores' activity scores are laid out on a profile: bosses, clue scrolls, and everything else. Anything not named below is a boss,
// so a new one shows up in the right place the day the hiscores add it.

const OTHER = [
  'Collections Logged',
  'Rifts closed',
  'Soul Wars Zeal',
  'Colosseum Glory',
  'LMS - Rank',
  'PvP Arena - Rank',
  'Bounty Hunter - Hunter',
  'Bounty Hunter - Rogue',
  'Bounty Hunter (Legacy) - Hunter',
  'Bounty Hunter (Legacy) - Rogue',
  'League Points',
  'Deadman Points',
  'Grid Points',
]
const CLUES = ['all', 'beginner', 'easy', 'medium', 'hard', 'elite', 'master'].map((tier) => `Clue Scrolls (${tier})`)
const LABELS = { 'LMS - Rank': 'Last Man Standing', 'PvP Arena - Rank': 'PvP Arena' }
// The three seasonal point tables have no picture of their own.
const NO_ICON = new Set(['League Points', 'Deadman Points', 'Grid Points'])

export const isClue = (name) => name.startsWith('Clue Scrolls')
// A competition counts a score that goes up: not a rank, and not the points of a seasonal game mode (the server keeps the same list, utils/competitions.js).
const NOT_RACEABLE = ['League Points', 'Deadman Points', 'Grid Points', 'LMS - Rank', 'PvP Arena - Rank']
export const isRaceable = (name) => typeof name === 'string' && name.length > 0 && !NOT_RACEABLE.includes(name)
export const isBoss = (name) => !isClue(name) && !OTHER.includes(name)

export function activityLabel(name) {
  const tier = /^Clue Scrolls \((\w+)\)$/.exec(name)?.[1]
  if (tier) return tier === 'all' ? 'All clues' : `${tier[0].toUpperCase()}${tier.slice(1)} clues`
  return LABELS[name] || name
}

/**
 * The picture for an activity, or null: the wiki's drawing at about the width it is shown (`size` CSS pixels, doubled for sharp screens; see
 * data/activityArt.js), or the official hiscores icon for an activity with no drawing. That icon is only 18 pixels wide, so it is the last resort.
 */
export function activityIcon(name, size = 28) {
  if (NO_ICON.has(name)) return null
  return ACTIVITY_ART[name] ? gameImage(`w${artWidth(size)}`, ACTIVITY_ART[name]) : activityHiscoresIcon(name)
}

/** The official hiscores' own small icon (18 pixels wide) for an activity. */
export const activityHiscoresIcon = (name) => gameImage('game', `game_icon_${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.png`)

// Most first; the tables with a set order keep it.
const SORTS = {
  score: () => (a, b) => b.score - a.score || a.name.localeCompare(b.name),
  gain: (period) => (a, b) => (b.gains[period] || 0) - (a.gains[period] || 0) || b.score - a.score,
  rank: () => (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || b.score - a.score,
}
const placed = (order) => (a, b) => order.indexOf(a.name) - order.indexOf(b.name)

/** { bosses, clues, others } from the server's rows; bosses in the chosen order ('score', 'gain' or 'rank'). */
export function groupActivities(items, { sort = 'score', period = 'week' } = {}) {
  const list = items || []
  return {
    bosses: list.filter((a) => isBoss(a.name)).sort((SORTS[sort] || SORTS.score)(period)),
    clues: list.filter((a) => isClue(a.name)).sort(placed(CLUES)),
    others: list.filter((a) => OTHER.includes(a.name)).sort(placed(OTHER)),
  }
}
