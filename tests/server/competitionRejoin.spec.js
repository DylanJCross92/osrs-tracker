// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { addEntrantToOpenCompetitions, removeEntrantFromOpenCompetitions } from '../../server/src/services/competitions.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/players.service.js', () => ({ refreshPlayer: vi.fn(async () => true), latestSnapshot: vi.fn(async () => null) }))
vi.mock('../../server/src/services/clanEvents.service.js', () => ({ enqueueClanEvent: vi.fn() }))

const RUNNING = { id: 60, clan_id: 71, status: 'running', metric: 'skill_xp', skill: 'Mining', starts_at: '2026-12-30T19:05:54Z' }
const sqls = () => pool.query.mock.calls.map(([sql]) => sql.replace(/\s+/g, ' '))

beforeEach(() => {
  pool.query.mockReset()
})

describe('leaving and coming back to a clan during a competition', () => {
  it('keeps the starting number of whoever leaves a running competition, before removing them', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    await removeEntrantFromOpenCompetitions(71, 3)
    const all = sqls()
    const keep = all.findIndex((q) => q.startsWith('INSERT INTO competition_left'))
    const drop = all.findIndex((q) => q.startsWith('DELETE FROM competition_members'))
    expect(keep).toBeGreaterThanOrEqual(0)
    expect(keep).toBeLessThan(drop)
    expect(all[keep]).toContain("c.status = 'running'")
  })

  it('puts the kept start back when they return, without guessing a new one', async () => {
    pool.query.mockImplementation(async (sql) => {
      if (sql.startsWith('SELECT * FROM competitions')) return { rows: [RUNNING] }
      if (sql.startsWith('DELETE FROM competition_left')) return { rows: [{ start_xp: '10274640', start_at: '2026-12-30T19:05:54Z' }] }
      return { rows: [] }
    })
    await addEntrantToOpenCompetitions(71, { id: 3, username: 'Dylanz297' })
    const restore = pool.query.mock.calls.find(([sql]) => sql.includes('UPDATE competition_members SET start_xp'))
    expect(restore[1]).toEqual([60, 3, '10274640', '2026-12-30T19:05:54Z'])
  })
})
