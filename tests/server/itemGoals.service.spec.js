import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { getProfileItemGoals, setProfileItemGoals } from '../../server/src/services/itemGoals.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const T = '2026-12-17T12:00:00.000Z'
const stored = [{ id: 'twisted-bow', addedAt: T, gotAt: null, startKc: 3, kills: null }]

describe('a profile\'s item goals', () => {
  beforeEach(() => pool.query.mockReset())

  it('is off and empty for a profile that never set any', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    expect(await getProfileItemGoals(1)).toEqual({ show: false, goals: [] })
    expect(await getProfileItemGoals(1, { owner: true })).toEqual({ show: false, goals: [] })
  })

  it('shows visitors the list only while it is on, and always shows the owner', async () => {
    pool.query.mockResolvedValue({ rows: [{ show: false, goals: stored }] })
    expect(await getProfileItemGoals(1)).toEqual({ show: false, goals: [] })
    expect(await getProfileItemGoals(1, { owner: true })).toEqual({ show: false, goals: stored })
    pool.query.mockResolvedValue({ rows: [{ show: true, goals: stored }] })
    expect((await getProfileItemGoals(1)).goals).toEqual(stored)
  })

  it('keeps a goal hidden from its card to the owner alone', async () => {
    pool.query.mockResolvedValue({ rows: [{ show: true, goals: [...stored, { id: 'bandos-chestplate', addedAt: T, hidden: true }] }] })
    expect((await getProfileItemGoals(1)).goals).toEqual(stored)
    const mine = (await getProfileItemGoals(1, { owner: true })).goals
    expect(mine[1]).toMatchObject({ id: 'bandos-chestplate', hidden: true })
  })

  it('saves a cleaned list and only switches on for an explicit true', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ show: false, goals: [] }] })
    await setProfileItemGoals(5, { show: 'yes', goals: [{ id: 'twisted-bow', addedAt: T }, { id: 'Bad Id' }, 'junk'] })
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain('ON CONFLICT (player_id)')
    expect(params[0]).toBe(5)
    expect(params[1]).toBe(false)
    expect(JSON.parse(params[2])).toEqual([{ id: 'twisted-bow', addedAt: T, gotAt: null, startKc: null, kills: null }])
  })
})
