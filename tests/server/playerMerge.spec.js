import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { fetchHiscores, HiscoresUnavailableError, PlayerNotFoundError } from '../../server/src/services/osrsHiscores.service.js'
import { dropFromList, recordSnapshot } from '../../server/src/services/players.service.js'
import { mergePlayers, mergePreview } from '../../server/src/services/playerMerge.service.js'

const client = { query: vi.fn(), release: vi.fn() }
vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn(async () => client) } }))
vi.mock('../../server/src/services/osrsHiscores.service.js', async (original) => ({ ...(await original()), fetchHiscores: vi.fn() }))
vi.mock('../../server/src/services/players.service.js', () => ({ recordSnapshot: vi.fn(async () => ({})), updatePlayerInList: vi.fn(async () => {}), dropFromList: vi.fn() }))
vi.mock('../../server/src/services/milestones.service.js', () => ({ syncMilestonesSafe: vi.fn() }))

const admin = { id: 9 }
const OLD = { id: 1, username: 'Old Name', display_name: 'Old Name', mode: 'main' }
const NEW = { id: 2, username: 'New Name', display_name: 'New Name', mode: 'main' }
const xp = (n) => ({ Attack: { xp: n } })

/** Answers the service's reads by what they ask for. `owners` is the verified owner of each player id. */
function database({ to = [NEW], owners = {}, before = xp(1000), alias = [] } = {}) {
  pool.query.mockImplementation(async (sql, params) => {
    if (/FROM players WHERE id = \$1/.test(sql)) return { rows: params[0] === 1 ? [OLD] : [] }
    if (/FROM players WHERE lower\(username\) = lower\(\$1\)/.test(sql)) return { rows: params[0].toLowerCase() === 'old name' ? [OLD] : to }
    if (/SELECT user_id FROM profile_claims/.test(sql)) return { rows: owners[params[0]] ? [{ user_id: owners[params[0]] }] : [] }
    if (/count\(\*\)::int AS n FROM snapshots n/.test(sql)) return { rows: [{ n: 0 }] }
    if (/SELECT skills FROM snapshots/.test(sql)) return { rows: before ? [{ skills: before }] : [] }
    if (/FROM player_names a JOIN players/.test(sql)) return { rows: alias }
    return { rows: [{}] }
  })
}
const ran = (re) => client.query.mock.calls.filter(([sql]) => re.test(sql))

describe('changing a player\'s name for them', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fetchHiscores.mockResolvedValue({ skills: xp(2000) })
    client.query.mockResolvedValue({ rows: [] })
  })

  it('folds the newer profile into the older one, keeps the old name and records a snapshot', async () => {
    database()
    expect(await mergePlayers(admin, 1, ' New  Name ')).toEqual({ username: 'New Name', merged: true })
    expect(ran(/UPDATE snapshots SET player_id = \$1/)[0][1]).toEqual([1, 2])
    expect(ran(/^DELETE FROM players WHERE id = \$1/)[0][1]).toEqual([2])
    expect(ran(/INSERT INTO player_names/)[0][1]).toEqual([1, 'Old Name', 'Old Name', 9])
    expect(ran(/UPDATE players SET username/)[0][1]).toEqual([[1], 'New Name'])
    expect(ran(/COMMIT/)).toHaveLength(1)
    expect(dropFromList).toHaveBeenCalledWith([{ id: 2, mode: 'main' }])
    expect(recordSnapshot).toHaveBeenCalledWith(1, { skills: xp(2000) })
  })

  it('renames only, when nothing is tracked under the new name', async () => {
    database({ to: [] })
    expect(await mergePlayers(admin, 1, 'New Name')).toEqual({ username: 'New Name', merged: false })
    expect(ran(/DELETE FROM players/)).toHaveLength(0)
  })

  it('stops when two different accounts own the two profiles, even when forced', async () => {
    database({ owners: { 1: 5, 2: 6 } })
    await expect(mergePlayers(admin, 1, 'New Name', { force: true })).rejects.toMatchObject({ status: 409 })
    expect(pool.connect).not.toHaveBeenCalled()
  })

  it('lets one owner of both through', async () => {
    database({ owners: { 1: 5, 2: 5 } })
    expect((await mergePreview(1, 'New Name')).blockers).toEqual([])
  })

  it('stops, even with a go-ahead, when the new name has less experience than the profile already had: it cannot be the same character', async () => {
    database({ before: xp(5000) })
    const preview = await mergePreview(1, 'New Name')
    expect(preview.verified).toBe(false)
    expect(preview.blockers[0]).toMatch(/cannot be the same character.*less experience/)
    await expect(mergePlayers(admin, 1, 'New Name')).rejects.toMatchObject({ status: 409 })
    await expect(mergePlayers(admin, 1, 'New Name', { force: true })).rejects.toMatchObject({ status: 409 })
    expect(pool.connect).not.toHaveBeenCalled()
  })

  it('stops when the new name is not on the hiscores, or they are not answering, because nothing shows it is the same character', async () => {
    fetchHiscores.mockRejectedValue(new PlayerNotFoundError('New Name'))
    database({ to: [] })
    const preview = await mergePreview(1, 'New Name')
    expect(preview.blockers[0]).toMatch(/not on the hiscores, so it cannot be verified/)
    await expect(mergePlayers(admin, 1, 'New Name', { force: true })).rejects.toMatchObject({ status: 409 })
    fetchHiscores.mockRejectedValue(new HiscoresUnavailableError())
    database({ to: [] })
    expect((await mergePreview(1, 'New Name')).blockers[0]).toMatch(/not answering, so the new name cannot be verified/)
    expect(pool.connect).not.toHaveBeenCalled()
  })

  it('says it is likely the same character when every skill has at least as much experience', async () => {
    database()
    const preview = await mergePreview(1, 'New Name')
    expect(preview.verified).toBe(true)
    expect(preview.blockers).toEqual([])
  })

  it('refuses a name the game does not allow, the same name, and a player that is gone', async () => {
    database()
    await expect(mergePreview(1, '!!')).rejects.toMatchObject({ status: 400 })
    await expect(mergePreview(1, 'Old Name')).rejects.toMatchObject({ status: 400 })
    await expect(mergePreview(404, 'New Name')).rejects.toMatchObject({ status: 404 })
  })

  it('rolls back when something goes wrong part way', async () => {
    database()
    client.query.mockImplementation(async (sql) => {
      if (/UPDATE follows/.test(sql)) throw new Error('boom')
      return { rows: [] }
    })
    await expect(mergePlayers(admin, 1, 'New Name')).rejects.toThrow('boom')
    expect(ran(/ROLLBACK/)).toHaveLength(1)
    expect(dropFromList).not.toHaveBeenCalled()
  })
})
