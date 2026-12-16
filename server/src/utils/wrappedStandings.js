// Where a player's year stands among everyone else's on TickGains: the lines a Wrapped brags with. Pure, so the rules can be tested on their own.
// A line is only given when it is flattering and there are enough years to compare against, otherwise there is none.

/** Fewer years than this and a percentage says nothing. */
export const MIN_PLAYERS = 100
// "More XP than 40%" is not something anyone posts, and neither is being one of the common titles.
const MIN_AHEAD = 50
const RARE_AT_MOST = 25

/** rows: [{ persona, xp }], one per player with a Wrapped that year -> what bragFor compares against. */
export function summarizeStandings(rows) {
  const xp = rows.map((r) => Number(r.xp)).sort((a, b) => a - b)
  const personas = {}
  for (const r of rows) personas[r.persona] = (personas[r.persona] || 0) + 1
  return { players: rows.length, xp, personas }
}

// How many values in a sorted list are below `value`.
function countBelow(sorted, value) {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] < value) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** { xp?, persona? }: "More XP than 91% of players on TickGains", "Only 6% of players are The Marathoner". */
export function bragFor(wrapped, standings) {
  const out = {}
  if (!wrapped || !standings || standings.players < MIN_PLAYERS) return out
  // Rounded down, and never 100: the player is one of the people counted.
  const ahead = Math.min(Math.floor((countBelow(standings.xp, wrapped.totalXp) / standings.players) * 100), 99)
  if (ahead >= 99) out.xp = 'Top 1% for XP on TickGains'
  else if (ahead >= MIN_AHEAD) out.xp = `More XP than ${ahead}% of players on TickGains`
  const same = standings.personas[wrapped.persona?.key] || 0
  const share = (same / standings.players) * 100
  if (same > 0 && share <= RARE_AT_MOST && wrapped.persona.key !== 'adventurer') out.persona = share < 1 ? `Fewer than 1% of players are ${wrapped.persona.title}` : `Only ${Math.round(share)}% of players are ${wrapped.persona.title}`
  return out
}
