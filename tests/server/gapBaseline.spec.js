// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
const { baselineBeforeSql, gapFloorSql, GAP_AFTER_MS } = await import('../../server/src/services/players.service.js')

describe('gains and a gap in tracking', () => {
  it('starts a window no earlier than the newest snapshot inside it that came back from a gap', () => {
    const sql = gapFloorSql('$cutoff', 'p.id', 's.captured_at')
    expect(sql).toContain('g.gap_from IS NOT NULL')
    expect(sql).toContain('g.captured_at > $cutoff')
    expect(sql).toContain('g.captured_at <= s.captured_at')
    expect(sql).toContain("'-infinity'::timestamptz")
  })

  it('applies that to both ways a baseline is chosen, for every window', () => {
    for (const period of ['day', 'week', 'month']) {
      const sql = baselineBeforeSql(period, 'now()')
      expect(sql.match(/g\.gap_from IS NOT NULL/g)).toHaveLength(2)
    }
  })

  it('treats no check for a day and a half as a gap', () => {
    expect(GAP_AFTER_MS).toBe(36 * 3_600_000)
  })
})
