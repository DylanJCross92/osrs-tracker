import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { getActivityStats } from '../../server/src/services/activityStats.service.js'
import { activityRows } from '../../server/src/utils/activities.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

describe('activityRows', () => {
  it('gives what each score gained in each window', () => {
    const rows = activityRows({ Zulrah: [120, 900] }, { day: { Zulrah: [118, 910] }, week: { Zulrah: [100, null] } })
    expect(rows).toEqual([{ name: 'Zulrah', score: 120, rank: 900, gains: { day: 2, week: 20 } }])
  })

  it('does not count a score that was not on the hiscores yet as gained from nothing', () => {
    expect(activityRows({ 'Collections Logged': [501, 7] }, { week: {} })[0].gains.week).toBeNull()
  })

  it('never shows a loss (a rating that fell, or a Hardcore Worlds life starting again)', () => {
    expect(activityRows({ 'LMS - Rank': [500, 1] }, { week: { 'LMS - Rank': [900, 1] } })[0].gains.week).toBe(0)
  })
})

describe('getActivityStats', () => {
  beforeEach(() => {
    pool.query.mockReset()
  })

  it('is empty for a player whose scores were never saved', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    expect(await getActivityStats(3)).toEqual({ since: null, changedAt: null, items: [] })
  })

  it('measures from the newest reading before a window, or the first ever when there is none', async () => {
    const first = { captured_at: '2026-12-02T10:00:00Z', activities: { Zulrah: [10, 5] } }
    const latest = { captured_at: '2026-12-03T10:00:00Z', activities: { Zulrah: [30, 4] } }
    pool.query.mockImplementation(async (sql) => {
      if (!sql.includes('captured_at <')) return { rows: [sql.includes('DESC') ? latest : first] }
      // Only today's window has a reading from before it began.
      return { rows: sql.includes("interval '6 days'") || sql.includes("interval '29 days'") ? [] : [{ activities: { Zulrah: [25, 4] } }] }
    })
    const out = await getActivityStats(3)
    expect(out.since).toBe(first.captured_at)
    expect(out.items[0].gains).toEqual({ day: 5, week: 20, month: 20 })
  })
})
