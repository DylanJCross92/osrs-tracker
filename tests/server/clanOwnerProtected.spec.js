import { describe, it, expect, vi, beforeEach } from 'vitest'
import { pool } from '../../server/src/db.js'
import { removeMember } from '../../server/src/services/clans.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/players.service.js', () => ({
  addPlayer: vi.fn(),
  getPlayerByUsername: vi.fn(async (name) => ({ id: { owner: 1, mod: 2, plain: 3 }[name], username: name })),
}))
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification: vi.fn(), ownerOfPlayer: vi.fn() }))
vi.mock('../../server/src/services/competitions.service.js', () => ({
  addEntrantToOpenCompetitions: vi.fn(), getCompetition: vi.fn(), listClanCompetitions: vi.fn(), removeEntrantFromOpenCompetitions: vi.fn(async () => {}),
}))

const CLAN = { id: 7, owner_user_id: 100 }
// Account 100 owns the clan and profile 1; account 200 is a moderator through profile 2.
const CLAIMS = { 100: [1], 200: [2] }

beforeEach(() => {
  pool.query.mockReset()
  pool.query.mockImplementation(async (sql, params) => {
    if (sql.includes('FROM profile_claims')) return { rows: (CLAIMS[params[0]] || []).map((player_id) => ({ player_id })) }
    if (sql.includes('SELECT role FROM clan_members') && sql.includes('player_id = ANY')) return { rows: params[1].includes(2) ? [{ role: 'mod' }] : [] }
    if (sql.includes('SELECT role FROM clan_members')) return { rows: [{ role: params[1] === 3 ? 'member' : 'mod' }] }
    return { rows: [] }
  })
})

const deleted = () => pool.query.mock.calls.some(([sql]) => sql.startsWith('DELETE FROM clan_members'))

describe('removing members from a clan', () => {
  it('stops a moderator removing the owner, even when the owner profile is only a member', async () => {
    pool.query.mockImplementation(async (sql, params) => {
      if (sql.includes('FROM profile_claims')) return { rows: (CLAIMS[params[0]] || []).map((player_id) => ({ player_id })) }
      if (sql.includes('player_id = ANY')) return { rows: [{ role: 'mod' }] }
      return { rows: [{ role: 'member' }] }
    })
    await expect(removeMember({ id: 200 }, CLAN, 'owner')).rejects.toMatchObject({ status: 403 })
    expect(deleted()).toBe(false)
  })

  it('lets the owner remove a moderator, and a moderator remove an ordinary member', async () => {
    await removeMember({ id: 100 }, CLAN, 'mod')
    expect(deleted()).toBe(true)
    pool.query.mockClear()
    await removeMember({ id: 200 }, CLAN, 'plain')
    expect(deleted()).toBe(true)
  })

  it('never lets the owner leave their own clan (they delete it instead)', async () => {
    await expect(removeMember({ id: 100 }, CLAN, 'owner')).rejects.toMatchObject({ status: 403, message: expect.stringContaining('cannot leave') })
    expect(deleted()).toBe(false)
  })

  it('does not let a moderator or anyone else take the owner out either', async () => {
    await expect(removeMember({ id: 200 }, CLAN, 'owner')).rejects.toMatchObject({ status: 403 })
    expect(deleted()).toBe(false)
  })
})
