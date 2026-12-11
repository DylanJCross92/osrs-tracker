import { sameName } from '@/utils/sameName'
import { formatXp } from '@/utils/osrsSkills'

// The sums behind Discover's champions, and the words of a shared rank. Pure, so they can be tested without the page. (The rank card's own
// figures are worked out by the server: discoverCard in server/src/utils/discoverParts.js.)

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

/** The words a shared rank is copied as. */
export const shareText = (displayName, standing, period, url) =>
  `${displayName} is #${standing.rank.toLocaleString('en-US')} of ${standing.of.toLocaleString('en-US')} tracked OSRS accounts for XP ${periodOf(period).word} (+${formatXp(standing.xp)}) on TickGains: ${url}`
