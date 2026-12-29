import { describe, expect, it } from 'vitest'
import { humanize, rowsToCsv, sortedRows, usageRows } from '@/components/admin/statsv2/usageRows'

const features = [
  { key: '', total: 60, daily: [10, 10, 20, 20] },
  { key: 'planner', total: 30, daily: [10, 10, 5, 5] },
  { key: 'clans', total: 10, daily: [1, 1, 4, 4] },
  { key: 'items', total: 0, daily: [0, 0, 0, 0] },
]
const events = [
  { name: 'spa_page_view', total: 99, daily: [1, 1, 1, 1] },
  { name: 'planner_route_shared', total: 8, daily: [1, 1, 3, 3] },
  { name: 'search_started', total: 2, daily: [1, 1, 0, 0] },
]

describe('statistics usage rows', () => {
  it('names things for reading', () => {
    expect(humanize('planner_route_shared')).toBe('Planner route shared')
    expect(humanize('')).toBe('')
  })

  it('lists the parts of the site with their share and drops the unused', () => {
    const rows = usageRows('parts', features, events)
    expect(rows.map((r) => r.name)).toEqual(['Home', 'Planner', 'Clans'])
    expect(rows[0].share).toBeCloseTo(60)
    expect(rows[0].change.dir).toBe('up')
    expect(rows[1].change.dir).toBe('down')
  })

  it('lists actions without page views, with the part of the site each belongs to', () => {
    const rows = usageRows('actions', features, events)
    expect(rows.map((r) => r.name)).toEqual(['Planner route shared', 'Search started'])
    expect(rows[0].area).toBe('Sharing')
  })

  it('filters by a few words and sorts', () => {
    const rows = usageRows('parts', features, events)
    expect(sortedRows(rows, { query: 'plan' }).map((r) => r.name)).toEqual(['Planner'])
    expect(sortedRows(rows, { by: 'name' }).map((r) => r.name)).toEqual(['Clans', 'Home', 'Planner'])
    expect(sortedRows(rows, { by: 'change' })[0].name).toBe('Clans')
    expect(sortedRows(rows).map((r) => r.name)).toEqual(['Home', 'Planner', 'Clans'])
  })

  it('writes a CSV with quotes escaped', () => {
    const csv = rowsToCsv([{ name: 'A "b"', area: 'X', total: 5, share: 50, change: { pct: 10 } }])
    expect(csv.split('\n')).toEqual(['"Name","Area","Count","Share (%)","Change (%)"', '"A ""b""","X","5","50.0","10"'])
  })
})
