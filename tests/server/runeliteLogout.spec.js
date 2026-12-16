import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
const clientQuery = vi.fn()
vi.mock('../../server/src/db.js', () => ({ pool: { query: (...a) => query(...a), connect: async () => ({ query: clientQuery, release: () => {} }) } }))
const getPlayerByUsername = vi.fn()
const getLatestSnapshot = vi.fn()
const refreshPlayer = vi.fn()
vi.mock('../../server/src/services/players.service.js', () => ({ getPlayerByUsername: (...a) => getPlayerByUsername(...a), getLatestSnapshot: (...a) => getLatestSnapshot(...a), refreshPlayer: (...a) => refreshPlayer(...a) }))
vi.mock('../../server/src/services/discover.service.js', () => ({ invalidateDiscoverCache: () => {} }))
vi.mock('../../server/src/services/home.service.js', () => ({ invalidateHomeCache: () => {} }))
vi.mock('../../server/src/services/campfires.service.js', () => ({ invalidateCampfires: () => {} }))
const checkProofsFor = vi.fn()
vi.mock('../../server/src/services/runeliteClaim.service.js', () => ({ checkProofsFor: (...a) => checkProofsFor(...a) }))

const { noteLogout, LOGOUT_CHECKS_MS, LOGOUT_WATCHES_PER_HOUR } = await import('../../server/src/services/runelitePlugin.service.js')

describe('logging out with the plugin on', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    query.mockResolvedValue({ rows: [{ id: 7, display_name: 'Zezima' }] })
    clientQuery.mockImplementation(async (sql) => (sql.startsWith('SELECT') ? { rows: [{ display_name: 'Zezima', data: {}, history: [{ at: 'x', first: {} }] }] } : { rows: [] }))
    getPlayerByUsername.mockResolvedValue({ id: 3 })
    getLatestSnapshot.mockResolvedValue({ overallXp: 1000 })
  })
  afterEach(() => vi.useRealTimers())

  it('looks at the hiscores shortly afterwards, using the name on record', async () => {
    refreshPlayer.mockResolvedValue({ saved: false })
    expect(await noteLogout(1, 'key')).toBe(true)
    expect(getPlayerByUsername).toHaveBeenCalledWith('Zezima')
    expect(refreshPlayer).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(LOGOUT_CHECKS_MS[0])
    expect(refreshPlayer).toHaveBeenCalledTimes(1)
  })

  it('keeps looking while nothing has changed, then gives up', async () => {
    refreshPlayer.mockResolvedValue({ saved: false })
    await noteLogout(1, 'key')
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(refreshPlayer).toHaveBeenCalledTimes(LOGOUT_CHECKS_MS.length)
  })

  it('stops as soon as the new stats are in, and notes the gain in the sync history', async () => {
    refreshPlayer.mockResolvedValueOnce({ saved: false }).mockResolvedValue({ saved: true })
    getLatestSnapshot.mockResolvedValueOnce({ overallXp: 1000 }).mockResolvedValue({ overallXp: 49_210 })
    await noteLogout(1, 'key')
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(refreshPlayer).toHaveBeenCalledTimes(2)
    const saved = clientQuery.mock.calls.find(([sql]) => sql.startsWith('UPDATE runelite_characters SET history'))
    expect(JSON.parse(saved[1][1])[0].xp).toBe(48_210)
  })

  it('only acts on so many logouts an hour from one account', async () => {
    refreshPlayer.mockResolvedValue({ saved: false })
    for (let i = 0; i < LOGOUT_WATCHES_PER_HOUR; i++) expect(await noteLogout(99, 'key')).toBe(true)
    expect(await noteLogout(99, 'key')).toBe(false)
    expect(await noteLogout(100, 'key')).toBe(true)
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(await noteLogout(99, 'key')).toBe(true)
  })

  it('does nothing for a character this account has never synced, beyond checking for a waiting claim', async () => {
    query.mockResolvedValue({ rows: [] })
    expect(await noteLogout(1, 'key')).toBe(false)
    expect(checkProofsFor).toHaveBeenCalledWith(1, 'key')
    await vi.advanceTimersByTimeAsync(3_600_000)
    expect(refreshPlayer).not.toHaveBeenCalled()
  })
})
