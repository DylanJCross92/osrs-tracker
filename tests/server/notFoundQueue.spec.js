// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { markNotFound, unmarkNotFound } from '../../server/src/services/playerMerge.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn() } }))

describe('setting a profile aside as not found', () => {
  beforeEach(() => vi.clearAllMocks())

  it('marks it, keeping the first time it was marked and who did it', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ username: 'odesza33' }] })
    expect(await markNotFound({ id: 1 }, 7)).toEqual({ username: 'odesza33' })
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain('COALESCE(nf_marked_at, now())')
    expect(params).toEqual([7, 1])
  })

  it('puts it back in the main list', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ username: 'odesza33' }] })
    await unmarkNotFound(7)
    expect(pool.query.mock.calls[0][0]).toContain('nf_marked_at = NULL')
  })

  it('says so when the player is not tracked', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    await expect(markNotFound({ id: 1 }, 99)).rejects.toMatchObject({ status: 404 })
    await expect(unmarkNotFound(99)).rejects.toMatchObject({ status: 404 })
  })
})
