// The rows of the usage table on the new statistics Overview, from what the current statistics already load. Pure, so it is easy to test.
import { eventGroup } from '@/utils/eventGroups'
import { trend } from '../stats/overviewData'

/** "planner_route_shared" -> "Planner route shared". */
export function humanize(name) {
  const text = String(name || '').replace(/[_-]+/g, ' ').trim()
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}

const rowOf = (name, area, total, daily) => ({ name, area, total: Number(total) || 0, daily: (daily || []).map((v) => Number(v) || 0), change: trend(daily || []) })

/**
 * tab 'parts': page views per part of the site (features: [{ key, total, daily }], key '' is the home page).
 * tab 'actions': what people did, page views left out (events: [{ name, total, daily }]).
 * Rows with nothing in the range are left out. Each row gets `share`, its part of the tab's total, in per cent.
 */
export function usageRows(tab, features, events) {
  const rows =
    tab === 'actions'
      ? (events || []).filter((e) => eventGroup(e.name).key !== 'pages').map((e) => rowOf(humanize(e.name), eventGroup(e.name).label, e.total, e.daily))
      : (features || []).map((f) => rowOf(f.key ? humanize(f.key) : 'Home', 'Page views', f.total, f.daily))
  const kept = rows.filter((r) => r.total > 0)
  const all = kept.reduce((s, r) => s + r.total, 0)
  return kept.map((r) => ({ ...r, share: all ? (r.total / all) * 100 : 0 }))
}

const SORTS = {
  name: (a, b) => a.name.localeCompare(b.name),
  total: (a, b) => b.total - a.total,
  change: (a, b) => (b.change.pct ?? -Infinity) - (a.change.pct ?? -Infinity),
}
/** Rows filtered by a few words in the name or area, then ordered by `by` ('name', 'total' or 'change'); ties fall back to the biggest. */
export function sortedRows(rows, { by = 'total', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase()
  const kept = q ? rows.filter((r) => `${r.name} ${r.area}`.toLowerCase().includes(q)) : rows.slice()
  return kept.sort((a, b) => (SORTS[by] || SORTS.total)(a, b) || b.total - a.total)
}

const cell = (v) => `"${String(v).replace(/"/g, '""')}"`
/** The rows as a CSV text a spreadsheet opens. */
export function rowsToCsv(rows) {
  const head = ['Name', 'Area', 'Count', 'Share (%)', 'Change (%)']
  const lines = rows.map((r) => [r.name, r.area, r.total, r.share.toFixed(1), r.change.pct ?? ''].map(cell).join(','))
  return [head.map(cell).join(','), ...lines].join('\n')
}
