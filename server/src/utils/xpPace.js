// How fast a player trains a skill, and the day they should reach a level at that pace: the same calculation the dashboard's "What's next" uses
// (src/utils/weekDays.js paceRates and src/utils/dashboard.js whatsNext), so the Discord bot and the site give the same date. The server image does not
// carry the site's source, so this is a copy of the maths for one skill; tests/server/xpPace.spec.js checks it against the site's own functions.
//
// Days run 6 AM to 6 AM Eastern (see utils/dates.js). `snapshots` are the player's tracked snapshots, oldest first: { capturedAt, skills: { Mining: { xp } } }.

const GAME_TZ = 'America/New_York'
const DAY_START_HOUR = 6
const DAY_MS = 86_400_000

const parts = new Intl.DateTimeFormat('en-US', { timeZone: GAME_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
function wall(t) {
  const o = {}
  for (const p of parts.formatToParts(new Date(t))) if (p.type !== 'literal') o[p.type] = Number(p.value)
  return o
}
const pad = (n) => String(n).padStart(2, '0')
const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`

/** The 6 AM-to-6 AM day an instant belongs to, as 'YYYY-MM-DD'. */
export function gameDay(t) {
  const w = wall(t)
  if (w.hour >= DAY_START_HOUR) return keyOf(w.year, w.month, w.day)
  const prev = new Date(Date.UTC(w.year, w.month - 1, w.day) - DAY_MS)
  return keyOf(prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate())
}
const tzOffset = (t) => {
  const w = wall(t)
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(t / 1000) * 1000
}
/** The instant (ms) the game day containing `t` started. */
export function startOfGameDay(t = Date.now()) {
  const [y, m, d] = gameDay(t).split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d, DAY_START_HOUR)
  let instant = guess - tzOffset(guess)
  instant = guess - tzOffset(instant)
  return instant
}
const dayMs = (key) => Date.parse(`${key}T12:00:00Z`)
export const addGameDays = (key, n) => new Date(dayMs(key) + n * DAY_MS).toISOString().slice(0, 10)

const xpOf = (snap, skill) => Number(snap?.skills?.[skill]?.xp) || 0
const time = (snap) => new Date(snap.capturedAt).getTime()

/** Beyond this many days a date means nothing (the dashboard shows no date either). */
export const MAX_DAYS = 730

/**
 * The pace in `skill` and when `remaining` XP in it runs out.
 * Returns null when there is not enough history to measure. Otherwise:
 *   { skill, notTrained: true }           the skill has had nothing in the last days while others were trained (the dashboard does not project it)
 *   { skill, perDay: 0 }                  no XP in the skill over the last week
 *   { skill, perDay, offset, dateKey, days }  XP a day, game days from today the XP lands on (0 = today), that day as 'YYYY-MM-DD', and the days at that pace
 */
export function skillPace(snapshots, skill, remaining, now = Date.now()) {
  const list = snapshots || []
  if (list.length < 2) return null
  const todayStart = startOfGameDay(now)
  // The newest snapshot at or before t, else the oldest one there is.
  const at = (t) => {
    let found = list[0]
    for (const s of list) {
      if (time(s) <= t) found = s
      else break
    }
    return found
  }
  const edge = at(todayStart)
  const edges = [edge, ...[1, 2, 3, 4, 5, 6, 7].map((back) => at(startOfGameDay(dayMs(addGameDays(gameDay(now), -back)))))]
  const first = edges[7]
  const newest = list[list.length - 1]
  const spanMs = time(edge) - time(first)
  if (!(spanMs > 0)) return null
  const days = Math.max(spanMs / DAY_MS, 1)

  // What each skill gained, which says which ones are being trained now: those with XP today or in the two complete days before it.
  const names = Object.keys(newest.skills || {})
  const per = (name) => {
    const byDay = [0, 1, 2, 3, 4, 5, 6].map((i) => Math.max(xpOf(edges[i], name) - xpOf(edges[i + 1], name), 0))
    return { byDay, week: xpOf(edge, name) - xpOf(first, name), sofar: xpOf(newest, name) - xpOf(edge, name) }
  }
  const recent = new Set()
  let anyToday = false
  for (const name of names) {
    const p = per(name)
    if (p.sofar > 0) anyToday = true
    if (p.sofar > 0 || p.byDay[0] > 0 || p.byDay[1] > 0) recent.add(name)
  }
  if (recent.size && !recent.has(skill)) return { skill, notTrained: true }

  const mine = per(skill)
  const rate = Math.max(mine.week > 0 ? mine.week / days : 0, mine.sofar > 0 ? mine.sofar : 0)
  if (!(rate > 0)) return { skill, perDay: 0 }
  // A usual day of training it: the average of the days it was really trained (a day under a tenth of its best is a leftover).
  const best = Math.max(...mine.byDay)
  const trainedDays = best > 0 ? mine.byDay.filter((xp) => xp >= best / 10) : []
  const typical = trainedDays.length ? trainedDays.reduce((a, b) => a + b, 0) / trainedDays.length : 0
  // The skills trained now: those with XP today, or before any has come in, yesterday's.
  const trainingNow = anyToday ? mine.sofar > 0 : mine.byDay[0] > 0
  const todayTotal = Math.max(trainingNow ? typical : 0, rate)
  const leftToday = Math.max(todayTotal - Math.max(mine.sofar, 0), 0)
  const fitsToday = remaining <= leftToday
  const speed = fitsToday ? todayTotal : rate
  const offset = fitsToday ? 0 : Math.ceil((remaining - leftToday) / rate)
  return { skill, perDay: rate, offset, dateKey: addGameDays(gameDay(now), offset), days: remaining / speed }
}
