import { formatXp } from '@/utils/osrsSkills'

/** A finished day's fires, biggest first, as a message to paste into Discord or anywhere else. */
export function campfireRecap({ day, fires }, link) {
  const lines = fires.map((f, i) => `${i + 1}. ${f.skill}: ${formatXp(f.xp)} XP${f.keeper ? `, kept by ${f.keeper.displayName} (+${formatXp(f.keeper.gain)})` : ''}`)
  return [`🔥 ${day ? `${winnerDate(day)} at` : 'Yesterday at'} the TickGains campfires`, ...lines, link].join('\n')
}

/** "Dec 3" for a game day ('YYYY-MM-DD'). */
export const winnerDate = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })

/** The line that goes out with a Firekeeper's picture. It names the day, since a shared link is often read later. */
export function winnerText({ day, skill, keeper, biggest, mine }) {
  const on = winnerDate(day)
  if (!keeper) return `The ${skill} fire on TickGains, ${on}.`
  const gain = `+${formatXp(keeper.gain)} XP`
  if (mine) return biggest ? `I kept the ${skill} fire, the biggest on TickGains on ${on}, with ${gain}.` : `I was the ${skill} Firekeeper on TickGains on ${on} with ${gain}.`
  return biggest ? `${keeper.displayName} kept the ${skill} fire, the biggest on TickGains on ${on}, with ${gain}.` : `${keeper.displayName} was the ${skill} Firekeeper on TickGains on ${on} with ${gain}.`
}
