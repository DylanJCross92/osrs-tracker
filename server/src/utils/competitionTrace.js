// The "race trace" of a competition: how much each entrant had gained at set moments from the start, so the page can draw who led when.

const HOUR = 3_600_000
// How far apart the points are, the smallest that keeps the chart to `maxPoints`.
const STEPS = [1, 3, 6, 12, 24, 48, 96].map((h) => h * HOUR)

/** The moments to read, oldest first, from the start to the end (or to now while it runs). */
export function traceTimes(startMs, endMs, maxPoints = 48) {
  const span = endMs - startMs
  if (!(span > 0)) return []
  const step = STEPS.find((s) => span / s + 1 <= maxPoints) || Math.ceil(span / (maxPoints - 1))
  const times = []
  for (let t = startMs; t < endMs; t += step) times.push(t)
  times.push(endMs)
  return times
}

/**
 * Each entrant's gain at each moment.
 * - `members`: [{ playerId, username, displayName, startValue, startAtMs }] (startValue null: their start was never taken, so they are left out).
 * - `readings`: Map of playerId to [{ at (ms), value }], oldest first: what the hiscores said then.
 * An entrant's gain at a moment is their newest reading up to then, minus their start, never below nothing. Before an entrant's own start
 * (somebody who joined late) it is null, so a line begins when they did.
 */
export function buildTrace({ members, readings, times }) {
  const LATE_MS = 5 * 60_000
  const series = []
  for (const m of members) {
    if (m.startValue == null) continue
    const list = readings.get(m.playerId) || []
    let j = -1
    const values = times.map((t) => {
      if (m.startAtMs != null && t + LATE_MS < m.startAtMs) return null
      while (j + 1 < list.length && list[j + 1].at <= t) j++
      const v = j >= 0 ? list[j].value : m.startValue
      return Math.max(v - m.startValue, 0)
    })
    series.push({ playerId: m.playerId, username: m.username, displayName: m.displayName, values })
  }
  const last = (s) => s.values[s.values.length - 1] ?? 0
  series.sort((a, b) => last(b) - last(a) || String(a.username).localeCompare(String(b.username)))
  return series
}

/** What everyone together had gained at each moment: every entrant's value added up (a late joiner counts as nothing until they start). */
export function groupTotals(series, count) {
  const totals = new Array(count).fill(0)
  for (const s of series) for (let i = 0; i < count; i++) totals[i] += s.values[i] || 0
  return totals
}
