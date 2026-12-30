// What a competition's race trace (api: competitionsApi.trace) says, in words and numbers: who led, when the lead changed, which day was busiest.

/** Who was in front at each point, as indexes into `trace.series`, or -1 where nobody had gained anything. The leader stays in front on a tie. */
export function leadersAt(trace) {
  const series = trace?.series || []
  const n = trace?.times?.length || 0
  const out = []
  let lead = -1
  for (let i = 0; i < n; i++) {
    let best = -1
    let bestValue = 0
    series.forEach((s, k) => {
      const v = s.values[i]
      if (v != null && v > bestValue) [best, bestValue] = [k, v]
    })
    const current = lead >= 0 ? series[lead].values[i] : null
    // The one in front keeps it unless somebody is ahead of them.
    if (best >= 0 && (lead < 0 || (current ?? 0) < bestValue)) lead = best
    out.push(lead)
  }
  return out
}

/** Each time somebody took the lead from somebody else: [{ index, at, username, displayName }]. The first leader is not a change. */
export function leadChanges(trace) {
  const leaders = leadersAt(trace)
  const changes = []
  let prev = -1
  leaders.forEach((k, i) => {
    if (k >= 0 && prev >= 0 && k !== prev) changes.push({ index: i, at: trace.times[i], username: trace.series[k].username, displayName: trace.series[k].displayName })
    if (k >= 0) prev = k
  })
  return changes
}

/**
 * The day (in the viewer's time) when the most was gained altogether, as { day: 'YYYY-MM-DD', total }, worked out from the growth between points.
 * Null when there are too few points to tell days apart or nothing was gained.
 */
export function busiestDay(trace, dayOf = (ms) => new Date(ms).toLocaleDateString('en-CA')) {
  const times = (trace?.times || []).map((t) => new Date(t).getTime())
  if (times.length < 3) return null
  const totals = new Map()
  for (const s of trace.series) {
    for (let i = 1; i < times.length; i++) {
      const a = s.values[i - 1]
      const b = s.values[i]
      if (a == null || b == null || b <= a) continue
      // Counted on the day the growth ended, a moment earlier so one that ends at midnight belongs to the day it covered.
      const day = dayOf(times[i] - 1)
      totals.set(day, (totals.get(day) || 0) + (b - a))
    }
  }
  let best = null
  for (const [day, total] of totals) if (!best || total > best.total) best = { day, total }
  return best
}

/** A round upper bound and the steps up to it, for an axis: niceScale(7_440_000, 4) is { max: 8_000_000, ticks: [0, 2e6, 4e6, 6e6, 8e6] }. */
export function niceScale(top, wanted = 4) {
  if (!(top > 0)) return { max: 1, ticks: [0, 1] }
  const raw = top / wanted
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)
  const max = Math.ceil(top / step) * step
  const ticks = []
  for (let v = 0; v <= max + step / 2; v += step) ticks.push(v)
  return { max, ticks }
}

const markValues = (floor, ceil) => {
  const marks = []
  for (let base = 1; base <= ceil * 10 && marks.length < 400; base *= 10) for (const m of [1, 2.5, 5]) if (base * m >= floor && base * m <= ceil) marks.push(base * m)
  return marks
}

/**
 * The moments worth a line in a competition's activity feed, newest first: the start, who was first on the board, each time the lead changed hands,
 * players passing round numbers, the busiest hour and the biggest single hour of one player, and the group passing round numbers (1M, 2.5M, 5M ...).
 * `fmt` says an amount the way the competition counts. Only what the trace can show: its points are set moments, so a time is the first point where it
 * had happened.
 */
export function feedEvents(trace, { fmt = String, milestones = 5, startsAt = null, entrants = 0 } = {}) {
  const out = []
  const times = trace?.times || []
  const series = trace?.series || []
  if (!times.length) return out

  if (startsAt && entrants > 0) out.push({ kind: 'start', at: startsAt, title: 'The race began', detail: `${entrants} ${entrants === 1 ? 'player' : 'players'} at zero` })

  // Who got the first gain on the board
  let firstAt = -1
  for (let i = 0; i < times.length && firstAt < 0; i++) if (series.some((s) => (s.values[i] || 0) > 0)) firstAt = i
  if (firstAt >= 0) {
    const first = series.reduce((best, s) => ((s.values[firstAt] || 0) > (best?.values[firstAt] || 0) ? s : best), null)
    out.push({ kind: 'first', at: times[firstAt], title: `${first.displayName} was first on the board`, detail: `${fmt(first.values[firstAt])} at the first check` })
  }

  const leaders = leadersAt(trace)
  for (const ch of leadChanges(trace)) {
    const before = series[leaders[ch.index - 1]]
    out.push({ kind: 'lead', at: ch.at, title: `${ch.displayName} took the lead`, detail: before ? `Overtook ${before.displayName}` : '' })
  }

  // Round numbers (from a tenth of the leader's gain up): who was first to pass each, and how many have since
  const leaderTop = Math.max(...series.map((s) => Math.max(...s.values.map((v) => v || 0), 0)), 0)
  for (const mark of markValues(leaderTop / 10, leaderTop)) {
    let first = null
    let count = 0
    for (const s of series) {
      const i = s.values.findIndex((v) => (v || 0) >= mark)
      if (i < 0) continue
      count++
      if (i > 0 && (!first || i < first.i)) first = { i, s }
    }
    if (first) out.push({ kind: 'player', at: times[first.i], title: `${first.s.displayName} was first to pass ${fmt(mark)}`, detail: count > 1 ? `${count} players have passed it so far` : '' })
  }

  // The busiest hour for the whole group, and the biggest single hour of one player
  const totals = trace?.totals || []
  let hour = null
  for (let i = 1; i < totals.length; i++) {
    const d = (totals[i] || 0) - (totals[i - 1] || 0)
    if (d > 0 && (!hour || d > hour.d)) hour = { i, d }
  }
  if (hour) out.push({ kind: 'hour', at: times[hour.i], title: `${fmt(hour.d)} gained together in one hour`, detail: 'The busiest hour of the race' })
  let burst = null
  for (const s of series) {
    for (let i = 1; i < times.length; i++) {
      const d = (s.values[i] || 0) - (s.values[i - 1] || 0)
      if (d > 0 && (!burst || d > burst.d)) burst = { i, d, s }
    }
  }
  if (burst) out.push({ kind: 'burst', at: times[burst.i], title: `${burst.s.displayName} gained ${fmt(burst.d)} in one hour`, detail: 'The biggest hour of any player' })

  // The group passing round numbers (the latest few)
  const top = Math.max(...totals, 0)
  const gMarks = markValues(100, top)
  const passed = gMarks.map((mark) => ({ mark, i: totals.findIndex((v) => v >= mark) })).filter((m) => m.i > 0)
  for (const { mark, i } of passed.slice(-milestones)) out.push({ kind: 'group', at: times[i], title: `${fmt(mark)} gained together`, detail: '' })

  return out.sort((a, b) => new Date(b.at) - new Date(a.at) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
}
const KIND_ORDER = { start: 9, first: 8, group: 3, player: 4, lead: 2, hour: 5, burst: 6 }
