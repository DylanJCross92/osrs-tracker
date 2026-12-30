// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { ClaimError } from '../../server/src/services/claims.service.js'
import { getPlayerByUsername } from '../../server/src/services/players.service.js'
import { renameProfile } from '../../server/src/services/playerRename.service.js'
import { addNotification } from '../../server/src/services/inbox.service.js'
import { renameFromSync } from '../../server/src/services/runeliteRename.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/players.service.js', () => ({ getPlayerByUsername: vi.fn() }))
vi.mock('../../server/src/services/playerRename.service.js', () => ({ renameProfile: vi.fn() }))
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification: vi.fn(async () => true) }))

const recent = () => new Date(Date.now() - 86_400_000).toISOString()
const player = { id: 7, username: 'Old Name', displayName: 'Old Name' }

/** The history the character has, and whether the account owns the profile under the old name. */
function setup({ history = [{ at: recent(), renamed: ['Old Name', 'New Name'] }], owner = true } = {}) {
  pool.query.mockImplementation(async (sql) => {
    if (/FROM runelite_characters/.test(sql)) return { rows: [{ history }] }
    if (/FROM profile_claims/.test(sql)) return { rows: owner ? [{}] : [] }
    return { rows: [] }
  })
  getPlayerByUsername.mockResolvedValue(player)
}

beforeEach(() => {
  vi.clearAllMocks()
  renameProfile.mockResolvedValue({ username: 'New Name', displayName: 'New Name' })
})

describe('moving a profile to the name RuneLite saw', () => {
  it("renames the owner's profile without the waiting period and tells them", async () => {
    setup()
    expect(await renameFromSync(5, 'key')).toEqual({ renamed: { from: 'Old Name', to: 'New Name' } })
    expect(renameProfile).toHaveBeenCalledWith({ id: 5 }, player, 'New Name', { skipWait: true })
    expect(addNotification).toHaveBeenCalledWith(5, expect.objectContaining({ type: 'profile_renamed', link: '/player/New%20Name' }))
  })

  it('leaves a profile alone that the account does not own', async () => {
    setup({ owner: false })
    expect(await renameFromSync(5, 'key')).toBeNull()
    expect(renameProfile).not.toHaveBeenCalled()
  })

  it('does nothing when no name change was seen, or the profile already has the new name', async () => {
    setup({ history: [{ at: recent(), same: 2 }] })
    expect(await renameFromSync(5, 'key')).toBeNull()
    setup()
    getPlayerByUsername.mockResolvedValue({ ...player, username: 'New Name' })
    expect(await renameFromSync(5, 'key')).toBeNull()
    expect(renameProfile).not.toHaveBeenCalled()
  })

  it('waits and tries again on the next sync when the new name is not on the hiscores yet', async () => {
    setup()
    renameProfile.mockRejectedValue(new ClaimError('"New Name" is not on the hiscores yet.', 404))
    expect(await renameFromSync(5, 'key')).toEqual({ waiting: '"New Name" is not on the hiscores yet.' })
    expect(addNotification).not.toHaveBeenCalled()
  })

  it('never lets a failure break the sync', async () => {
    setup()
    renameProfile.mockRejectedValue(new Error('database down'))
    expect(await renameFromSync(5, 'key')).toBeNull()
  })
})
