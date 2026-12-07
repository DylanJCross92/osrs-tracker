import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { fetchHiscores, PlayerNotFoundError } from '../../server/src/services/osrsHiscores.service.js'
import { recordSnapshot } from '../../server/src/services/players.service.js'
import { ClaimError } from '../../server/src/services/claims.service.js'
import { renameProfile } from '../../server/src/services/playerRename.service.js'

const client = { query: vi.fn(), release: vi.fn() }
vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn(async () => client) } }))
vi.mock('../../server/src/services/osrsHiscores.service.js', async (original) => ({ ...(await original()), fetchHiscores: vi.fn() }))
vi.mock('../../server/src/services/players.service.js', () => ({ recordSnapshot: vi.fn(async () => ({})), updatePlayerInList: vi.fn(async () => {}) }))

const user = { id: 5 }
const player = { id: 1, username: 'OldName', displayName: 'OldName' }
const stats = { skills: { Attack: { xp: 2000 }, Magic: { xp: 900 } } }

/** Answers the service's queries in order by what they ask for. */
function database({ owner = true, last = null, taken = [], aliased = [], own = false, prev = [{ skills: { Attack: { xp: 1000 } } }] } = {}) {
  pool.query.mockImplementation(async (sql) => {
    if (/FROM profile_claims c JOIN players/.test(sql)) return { rows: owner ? [{}] : [] }
    if (/max\(changed_at\)/.test(sql)) return { rows: [{ at: last }] }
    if (/SELECT id FROM players WHERE lower\(username\) = \(SELECT/.test(sql)) return { rows: [{ id: 1 }, { id: 2 }] }
    if (/SELECT id, mode FROM players/.test(sql)) return { rows: taken }
    if (/FROM player_names WHERE lower/.test(sql)) return { rows: aliased }
    if (/AS yes/.test(sql)) return { rows: [{ yes: own }] }
    if (/FROM snapshots/.test(sql)) return { rows: prev }
    return { rows: [] }
  })
}
const ran = (re) => client.query.mock.calls.some(([sql]) => re.test(sql))

describe('renaming a claimed profile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchHiscores.mockResolvedValue(stats)
    client.query.mockResolvedValue({ rows: [] })
  })

  it('renames every character of the name, keeps the old name and records a snapshot', async () => {
    database()
    expect(await renameProfile(user, player, '  New Name ')).toEqual({ username: 'New Name', displayName: 'New Name' })
    expect(ran(/INSERT INTO player_names/)).toBe(true)
    const update = client.query.mock.calls.find(([sql]) => /UPDATE players SET username/.test(sql))
    expect(update[1]).toEqual([[1, 2], 'New Name'])
    expect(ran(/COMMIT/)).toBe(true)
    expect(recordSnapshot).toHaveBeenCalledWith(1, stats)
  })

  it('is only for the verified owner', async () => {
    database({ owner: false })
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 403 })
    expect(fetchHiscores).not.toHaveBeenCalled()
  })

  it('refuses a name the game does not allow', async () => {
    database()
    await expect(renameProfile(user, player, '!!')).rejects.toBeInstanceOf(ClaimError)
  })

  it('waits out the cooldown between renames', async () => {
    database({ last: new Date() })
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 429 })
  })

  it('needs the new name to be on the hiscores', async () => {
    database()
    fetchHiscores.mockRejectedValue(new PlayerNotFoundError('nope'))
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 404 })
    expect(ran(/BEGIN/)).toBe(false)
  })

  it('refuses stats with less experience than the profile already had', async () => {
    database({ prev: [{ skills: { Attack: { xp: 5000 } } }] })
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 409 })
    expect(ran(/BEGIN/)).toBe(false)
  })

  it("refuses another profile's old name, and a name that is another real profile", async () => {
    database({ aliased: [{ player_id: 9 }] })
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 409 })
    database({ taken: [{ id: 9, mode: 'main' }], own: true })
    await expect(renameProfile(user, player, 'New Name')).rejects.toMatchObject({ status: 409 })
  })

  it('replaces an empty stub made by a search of the new name', async () => {
    database({ taken: [{ id: 9, mode: 'main' }], own: false })
    await renameProfile(user, player, 'New Name')
    const del = client.query.mock.calls.find(([sql]) => /DELETE FROM players/.test(sql))
    expect(del[1]).toEqual([[9]])
  })

  it('changing only the capital letters needs no old name and no hiscores lookup', async () => {
    database({ last: new Date() })
    await renameProfile(user, player, 'oldname')
    expect(fetchHiscores).not.toHaveBeenCalled()
    expect(ran(/INSERT INTO player_names/)).toBe(false)
    expect(ran(/UPDATE players SET username/)).toBe(true)
  })
})
