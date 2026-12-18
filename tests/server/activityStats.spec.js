import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { getActivityHistory, getActivityStats } from '../../server/src/services/activityStats.service.js'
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

describe('getActivityHistory', () => {
  beforeEach(() => pool.query.mockReset())

  it('gives one score as a change log, matching the name the way the hiscores spell it', async () => {
    const row = (day, activities) => ({ captured_at: `2026-12-0${day}T00:00:00Z`, activities })
    pool.query.mockResolvedValue({
      rows: [row(1, {}), row(2, { "Kree'Arra": [5, 900] }), row(3, { "Kree'Arra": [5, 880], Zulrah: [1, 1] }), row(4, { "Kree'Arra": [12, 700] })],
    })
    expect(await getActivityHistory(3, "kree'arra")).toEqual({
      points: [
        { at: '2026-12-01T00:00:00Z', score: 0 },
        { at: '2026-12-02T00:00:00Z', score: 5 },
        { at: '2026-12-04T00:00:00Z', score: 12 },
      ],
    })
    expect(pool.query.mock.calls[0][1]).toEqual([3])
  })
})
