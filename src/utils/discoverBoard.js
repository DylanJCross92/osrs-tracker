import { sameName } from '@/utils/sameName'
import { formatXp } from '@/utils/osrsSkills'

// The sums behind Discover's champions and rank card. Pure, so they can be tested without the page.

// "Today" is the game day (it starts at 6 AM Eastern), the same one the skill champions and campfires use.
export const BOARD_PERIODS = [
  { key: 'day', label: 'Today', word: 'today', title: "Today's champions" },
  { key: 'week', label: '7 days', word: 'this week', title: "This week's champions" },
  { key: 'month', label: '30 days', word: 'this month', title: "This month's champions" },
]
export const periodOf = (key) => BOARD_PERIODS.find((p) => p.key === key) || BOARD_PERIODS[0]

/** Everyone who gained XP in the period, most first: [{ p, xp }]. */
export function ranked(players, period) {
  const rows = []
  for (const p of players) {
    const xp = p.gains?.[period]?.xp || 0
    if (xp > 0) rows.push({ p, xp })
  }
  return rows.sort((a, b) => b.xp - a.xp || (b.p.overallXp || 0) - (a.p.overallXp || 0))
}

export const findPlayer = (players, name) => (name ? players.find((p) => sameName(p.username, name) || sameName(p.displayName, name)) || null : null)

// The places worth aiming for, nearest first for whoever is asked about.
const GOALS = [
  { place: 3, from: 4, say: 'puts you in the top three' },
  { place: 10, from: 11, say: 'gets you into the top 10' },
  { place: 100, from: 101, say: 'puts you in the top 100' },
]

/**
 * Where a player stands on a ranked list: { rank, of, xp, goal: { need, pct, say } | null, crownGap }, or null when they gained nothing.
 * `goal` is the next place up worth naming; the top three have none, only how far the first place is (`crownGap`, 0 for the leader).
 */
export function standingOf(list, player) {
  const i = list.findIndex((r) => r.p.id === player?.id)
  if (i < 0) return null
  const rank = i + 1
  const { xp } = list[i]
  const target = rank <= 3 ? null : [...GOALS].reverse().find((g) => rank >= g.from)
  const mark = target ? list[target.place - 1].xp : 0
  return {
    rank,
    of: list.length,
    xp,
    goal: target ? { need: mark - xp + 1, pct: Math.min(100, Math.round((xp / mark) * 100)), say: target.say } : null,
    crownGap: rank === 1 ? 0 : list[0].xp - xp + 1,
  }
}

/** The words a shared rank is copied as. */
export const shareText = (displayName, standing, period, url) =>
  `${displayName} is #${standing.rank.toLocaleString('en-US')} of ${standing.of.toLocaleString('en-US')} tracked OSRS accounts for XP ${periodOf(period).word} (+${formatXp(standing.xp)}) on TickGains: ${url}`
