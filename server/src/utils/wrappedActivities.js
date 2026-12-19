// Boss kill counts, clue scrolls and minigame scores for TickGains Wrapped, worded once here so the story page and the share pictures say the same
// thing. Pure (no database), from two saved readings of a player's hiscores scores (see utils/activities.js).
//
// The totals are the hiscores' own, which count all time. What was gained is only known from when TickGains began saving these scores, so a year is
// only called "this year" when there is a reading from before it started; otherwise the gain says the day it is counted from.
//
// Which names are not bosses must match src/utils/hiscoreActivities.js (this folder ships without src/; a test keeps the two alike).
import { localDay } from './dates.js'
import { BOSS_ART } from './wrappedBossArt.js'

const ALL_CLUES = 'Clue Scrolls (all)'
const TIERS = ['Beginner', 'Easy', 'Medium', 'Hard', 'Elite', 'Master']
const tierName = (tier) => `Clue Scrolls (${tier.toLowerCase()})`
// In the order they are listed, with the name each goes by.
const OTHERS = [
  ['Collections Logged', 'Collections Logged'],
  ['Rifts closed', 'Rifts closed'],
  ['Soul Wars Zeal', 'Soul Wars Zeal'],
  ['Colosseum Glory', 'Colosseum Glory'],
  ['LMS - Rank', 'Last Man Standing'],
  ['PvP Arena - Rank', 'PvP Arena'],
  ['Bounty Hunter - Hunter', 'Bounty Hunter - Hunter'],
  ['Bounty Hunter - Rogue', 'Bounty Hunter - Rogue'],
  ['Bounty Hunter (Legacy) - Hunter', 'Bounty Hunter (Legacy) - Hunter'],
  ['Bounty Hunter (Legacy) - Rogue', 'Bounty Hunter (Legacy) - Rogue'],
]
// The seasonal point tables belong to other game modes, so they are not part of anyone's year.
const POINT_TABLES = ['League Points', 'Deadman Points', 'Grid Points']

export const isBoss = (name) => !name.startsWith('Clue Scrolls') && !POINT_TABLES.includes(name) && !OTHERS.some(([n]) => n === name)

const BOSS_ROWS = 5
const OTHER_ROWS_WITH_CLUES = 4
const OTHER_ROWS = 6

const num = (n) => n.toLocaleString('en-US')
const dayShort = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const sum = (list, of) => list.reduce((n, x) => n + of(x), 0)

function bossLog(scores, gainOf, since) {
  const all = Object.keys(scores)
    .filter(isBoss)
    .map((name) => ({ name, label: name, score: scores[name][0], gain: gainOf(name) }))
  if (!all.length) return null
  const total = sum(all, (b) => b.score)
  const gained = sum(all, (b) => b.gain)
  if (!since && gained > 0) {
    const hunted = all.filter((b) => b.gain > 0).sort((a, b) => b.gain - a.gain || b.score - a.score)
    return {
      headline: gained,
      unit: 'boss kills this year',
      line: `${hunted.length} ${hunted.length === 1 ? 'boss' : 'bosses'} hunted`,
      note: `${num(total)} all time`,
      art: BOSS_ART[hunted[0].name] || null,
      rows: hunted.slice(0, BOSS_ROWS).map((b) => ({ name: b.name, label: b.label, value: `+${num(b.gain)}`, change: null })),
    }
  }
  return {
    headline: total,
    unit: 'boss kills, all time',
    line: `across ${all.length} ${all.length === 1 ? 'boss' : 'bosses'}`,
    note: since && gained > 0 ? `+${num(gained)} since ${dayShort(since)}` : null,
    // The most killed boss, big: the sort below has to run first, so it is looked up on a sorted copy.
    art: BOSS_ART[[...all].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))[0].name] || null,
    rows: all
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      .slice(0, BOSS_ROWS)
      .map((b) => ({ name: b.name, label: b.label, value: num(b.score), change: b.gain > 0 ? `+${num(b.gain)}` : null })),
  }
}

function cluesAndMore(scores, gainOf, since) {
  const tiers = TIERS.filter((t) => scores[tierName(t)])
  const total = scores[ALL_CLUES]?.[0] ?? (tiers.length ? sum(tiers, (t) => scores[tierName(t)][0]) : null)
  const others = OTHERS.filter(([name]) => scores[name])
  if (total == null && !others.length) return null
  const gained = scores[ALL_CLUES] ? gainOf(ALL_CLUES) : sum(tiers, (t) => gainOf(tierName(t)))
  const yearly = !since && gained > 0
  const change = (gain) => (gain > 0 ? `+${num(gain)}` : null)
  const tiles = tiers.map((t) => {
    const gain = gainOf(tierName(t))
    return { label: t, value: yearly ? `+${num(gain)}` : num(scores[tierName(t)][0]), change: yearly ? null : change(gain) }
  })
  const rows = others.slice(0, total == null ? OTHER_ROWS : OTHER_ROWS_WITH_CLUES).map(([name, label]) => ({ name, label, value: num(scores[name][0]), change: change(gainOf(name)) }))
  // Any "+N" on the slide needs the day it is counted from, when that is not the whole year.
  const dated = !since ? null : gained > 0 ? `+${num(gained)} since ${dayShort(since)}` : [...tiles, ...rows].some((x) => x.change) ? `Gains counted since ${dayShort(since)}` : null
  return {
    kicker: total == null ? 'Minigames and more' : others.length ? 'Clues and more' : 'Clue scrolls',
    short: total == null ? 'Minigames' : others.length ? 'Clues & more' : 'Clues',
    headline: total == null ? null : yearly ? gained : total,
    unit: total == null ? null : yearly ? 'clue scrolls this year' : 'clue scrolls, all time',
    note: yearly ? `${num(total)} all time` : dated,
    tiles,
    rows,
  }
}

/**
 * The year's boss, clue and minigame figures, or null when the player has none to show.
 * `base` and `latest` are readings { capturedAt, activities: { name: [score, rank] } }: the one the year is measured from and the newest in it.
 * `fromStart` says `base` is from before the year began, so the gains are the whole year's.
 */
export function wrappedActivities({ base, latest, fromStart }) {
  if (!latest) return null
  const scores = latest.activities || {}
  // A score that was not on the hiscores at the start counts as no gain: they leave low scores out, so its appearing is not that much gained.
  const gainOf = (name) => (scores[name] && base?.activities?.[name] ? Math.max(scores[name][0] - base.activities[name][0], 0) : 0)
  const since = fromStart || !base ? null : localDay(base.capturedAt)
  const bosses = bossLog(scores, gainOf, since)
  const extras = cluesAndMore(scores, gainOf, since)
  return bosses || extras ? { since, bosses, extras } : null
}
