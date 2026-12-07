import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { currentNameFor, currentNamesFor } from '../../server/src/services/playerAliases.service.js'
import { getPlayerByUsername } from '../../server/src/services/players.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))

const row = { id: 7, username: 'NewName', display_name: 'NewName', created_at: new Date(0), mode: 'main', hardcore_status: null, wom_import_status: 'done' }

describe('old names of renamed profiles', () => {
  beforeEach(() => vi.resetAllMocks())

  it('finds the current name, ignoring case', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ username: 'NewName' }] })
    expect(await currentNameFor('OLDNAME')).toBe('NewName')
    expect(pool.query.mock.calls[0][0]).toMatch(/lower\(a\.username\) = lower\(\$1\)/)
    expect(pool.query.mock.calls[0][0]).toMatch(/365 days/)
  })

  it('answers null for a name nobody had', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] })
    expect(await currentNameFor('Nobody')).toBeNull()
  })

  it('maps several old names at once, by lower case', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ old: 'oldone', username: 'NewOne' }] })
    expect(await currentNamesFor(['OldOne', 'oldone', 'Other'])).toEqual({ oldone: 'NewOne' })
    expect(pool.query.mock.calls[0][1][0]).toEqual(['oldone', 'other'])
    expect(await currentNamesFor([])).toEqual({})
  })

  it('opens a profile by its old name, as the profile under its new name', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [] }) // no current player with the old name
      .mockResolvedValueOnce({ rows: [{ username: 'NewName' }] }) // the alias
      .mockResolvedValueOnce({ rows: [row] }) // the player under the new name
    const p = await getPlayerByUsername('OldName')
    expect(p.username).toBe('NewName')
    expect(pool.query.mock.calls[2][1]).toEqual(['NewName'])
  })

  it('prefers a real player with that name over an old name', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...row, username: 'OldName', display_name: 'OldName' }] })
    expect((await getPlayerByUsername('OldName')).username).toBe('OldName')
    expect(pool.query).toHaveBeenCalledTimes(1)
  })
})
