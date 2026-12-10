// Turns the per-day page views of each part of the site (see statsApi.features) into what the feature-use chart and list show: per day or per week,
// with the busiest parts first and how the last seven days compare with the seven before. Pure functions.
import { areaLabel, isHour } from '@/components/admin/stats/statsFormat'

const DAY = 86_400_000
const parse = (d) => Date.parse(`${d}T00:00:00Z`)
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)

/** The Monday of the week a 'YYYY-MM-DD' day is in. */
export function weekStart(day) {
  const ms = parse(day)
  const dow = (new Date(ms).getUTCDay() + 6) % 7 // Monday = 0
  return iso(ms - dow * DAY)
}

const sum = (list) => list.reduce((s, n) => s + n, 0)

/**
 * data: { labels, features: [{ key, daily }] } (oldest first). Labels that are hours (the 24 hour view) are all shown, and recent / before are then
 * the last 12 hours and the 12 before them. mode: 'day' (the last `days` days) or 'week' (whole weeks, Monday to Sunday, the newest
 * one still running). Returns { labels, partial, rows: [{ key, label, values, total, recent, before, change }], top }:
 *  - values: the views per day or per week, lined up with labels
 *  - recent / before: the last seven days, and the seven days before them (change is the difference as a share of `before`, null when there was nothing before)
 *  - rows beyond `limit` are folded into one "Everything else" row; top is the `topN` busiest rows kept for the chart
 */
export function buildUsage(data, { mode = 'day', days = 30, limit = 12, topN = 4 } = {}) {
  const labels = data?.labels || []
  const features = data?.features || []
  const n = labels.length
  const hourly = isHour(labels[0] || '')
  const span = hourly ? 12 : 7
  let slots
  if (mode === 'week') {
    // Whole weeks only at the start: the oldest week is dropped when the data starts part way through it.
    const groups = new Map()
    labels.forEach((d, i) => {
      const w = weekStart(d)
      if (!groups.has(w)) groups.set(w, [])
      groups.get(w).push(i)
    })
    slots = [...groups.entries()].map(([label, idx]) => ({ label, idx }))
    if (slots.length > 1 && weekStart(labels[0]) !== labels[0]) slots.shift()
  } else if (hourly) {
    slots = labels.map((label, i) => ({ label, idx: [i] }))
  } else {
    slots = labels.slice(Math.max(0, n - days)).map((label, k) => ({ label, idx: [Math.max(0, n - days) + k] }))
  }
  const base = features.map((f) => {
    const daily = f.daily || []
    return {
      key: f.key,
      label: areaLabel(f.key),
      values: slots.map((s) => sum(s.idx.map((i) => daily[i] || 0))),
      total: 0,
      recent: sum(daily.slice(Math.max(0, n - span), n)),
      before: sum(daily.slice(Math.max(0, n - span * 2), Math.max(0, n - span))),
    }
  })
  const finish = (r) => ({ ...r, total: sum(r.values), change: r.before > 0 ? (r.recent - r.before) / r.before : null })
  const rows = base.map(finish).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
  const shown = rows.slice(0, limit)
  const rest = rows.slice(limit)
  if (rest.length) {
    shown.push(finish({ key: '_rest', label: 'Everything else', values: slots.map((_, i) => sum(rest.map((r) => r.values[i]))), recent: sum(rest.map((r) => r.recent)), before: sum(rest.map((r) => r.before)) }))
  }
  return { labels: slots.map((s) => s.label), partial: mode === 'week' && slots.length > 0, rows: shown, top: rows.slice(0, topN) }
}
