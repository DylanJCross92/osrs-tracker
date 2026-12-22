// TickGains Wrapped on the client: which year to look back on, when to point people at it, and the words each slide uses. The numbers come from the server.

// December and January are the Wrapped season: the year that is ending, or that just ended. The page itself is there all year.
export function wrappedSeason(now = new Date()) {
  const month = now.getMonth()
  if (month === 11) return { open: true, year: now.getFullYear() }
  if (month === 0) return { open: true, year: now.getFullYear() - 1 }
  return { open: false, year: now.getFullYear() }
}

/** The year to show: ?year= when it is a sensible one, else the season's year (this year outside the season). */
export function wrappedYear(raw, now = new Date()) {
  const n = Number(raw)
  const thisYear = now.getFullYear()
  return Number.isInteger(n) && n >= 2020 && n <= thisYear ? n : wrappedSeason(now).year
}

const MONTH_DAY = { month: 'short', day: 'numeric', timeZone: 'UTC' }
/** 'Mar 4' from a game-day key ('2026-03-04'). */
export const dayLabel = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', MONTH_DAY)
/** 'Saturday, January 3' from a game-day key. */
export const dayLong = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
export const rangeLabel = (a, b) => (a === b ? dayLabel(a) : `${dayLabel(a)} to ${dayLabel(b)}`)

/** The text a person posts with their Wrapped. `challenge` asks whoever reads it to beat it (the year card ends on a way to take that up). */
export function shareText(w, { challenge = false } = {}) {
  const xp = w.totalXp >= 1_000_000 ? `${(w.totalXp / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : w.totalXp >= 1000 ? `${Math.round(w.totalXp / 1000)}K` : String(w.totalXp)
  const brag = w.brag?.xp ? ` ${w.brag.xp}.` : ''
  return `My ${w.year} in OSRS: ${xp} XP${w.daily ? ` on ${w.activeDays} days` : ''}. I'm ${w.persona.title}.${brag}${challenge ? ' Think you can beat it?' : ''} #TickGainsWrapped`
}

/** The height of a month's bar in the chart, 0 to 100 (a month with some XP is never invisible). */
export function barHeight(xp, top) {
  if (!(xp > 0) || !(top > 0)) return 0
  return Math.max(Math.round((xp / top) * 100), 6)
}
