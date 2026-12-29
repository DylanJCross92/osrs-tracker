import { describe, expect, it, vi, beforeEach } from 'vitest'

const lockQuery = vi.fn()
const release = vi.fn()
vi.mock('../../server/src/db.js', () => ({ pool: { connect: vi.fn(async () => ({ query: lockQuery, release })) } }))
vi.mock('../../server/src/services/clanActivity.service.js', () => ({ clansNeedingActivity: vi.fn(), refreshClanActivity: vi.fn(async () => ({})) }))

const { clansNeedingActivity, refreshClanActivity } = await import('../../server/src/services/clanActivity.service.js')
const { runClanActivityPass } = await import('../../server/src/jobs/clanActivity.js')

beforeEach(() => {
  lockQuery.mockReset()
  release.mockReset()
  clansNeedingActivity.mockReset()
  refreshClanActivity.mockClear()
})

describe('the clan activity job', () => {
  it('refreshes each clan that needs it, one at a time, and lets go of its lock', async () => {
    lockQuery.mockResolvedValue({ rows: [{ ok: true }] })
    clansNeedingActivity.mockResolvedValue([4, 9])
    expect(await runClanActivityPass()).toBe(2)
    expect(refreshClanActivity.mock.calls.map(([c]) => c.id)).toEqual([4, 9])
    expect(lockQuery.mock.calls.some(([sql]) => /pg_advisory_unlock/.test(sql))).toBe(true)
    expect(release).toHaveBeenCalled()
  })

  it('does nothing when another server holds the lock', async () => {
    lockQuery.mockResolvedValue({ rows: [{ ok: false }] })
    expect(await runClanActivityPass()).toBe(0)
    expect(clansNeedingActivity).not.toHaveBeenCalled()
  })
})
