import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.hoisted(() => vi.fn())
const connect = vi.hoisted(() => vi.fn())
vi.mock('../../server/src/db.js', () => ({ pool: { query, connect } }))
vi.mock('../../server/src/services/osrsHiscores.service.js', () => ({ fetchHiscores: vi.fn(), HiscoresUnavailableError: class extends Error {}, PlayerNotFoundError: class extends Error {} }))
vi.mock('../../server/src/services/players.service.js', () => ({ recordSnapshot: vi.fn(), ensureHardcoreRow: vi.fn() }))
vi.mock('../../server/src/services/playerHiscores.service.js', async () => {
  const { fetchHiscores } = await import('../../server/src/services/osrsHiscores.service.js')
  return { fetchPlayerHiscores: (p) => fetchHiscores(p.username, p.mode) }
})
vi.mock('../../server/src/services/hardcore.service.js', () => ({ recordHardcoreMiss: vi.fn() }))
vi.mock('../../server/src/services/discover.service.js', () => ({ invalidateDiscoverCache: vi.fn(), getDiscover: vi.fn().mockResolvedValue({}) }))
vi.mock('../../server/src/services/home.service.js', () => ({ invalidateHomeCache: vi.fn() }))

const { boundarySweepMs, boundaryStartDelayMs, planBoundarySweep, selectBoundaryPlayers, BOUNDARY_PREP_MINUTES } = await import('../../server/src/jobs/sync.js')
const { fetchHiscores } = await import('../../server/src/services/osrsHiscores.service.js')
const { recordSnapshot } = await import('../../server/src/services/players.service.js')

const MIN = 60_000
beforeEach(() => query.mockReset())
afterEach(() => vi.useRealTimers())

describe('timing the closing sweep so that it ends at 6:00', () => {
  it('takes longer the more players there are, and nothing for nobody', () => {
    expect(boundarySweepMs(0)).toBe(0)
    expect(boundarySweepMs(600)).toBeGreaterThan(boundarySweepMs(60))
    // About 3 players a second with six workers: a thousand players is a few minutes, not an hour
    expect(boundarySweepMs(1000)).toBeGreaterThan(2 * MIN)
    expect(boundarySweepMs(1000)).toBeLessThan(10 * MIN)
  })

  it('starts the sweep that long before 6:00, counted from the 5:40 prep job', () => {
    const wait = boundaryStartDelayMs(300)
    expect(wait).toBe(BOUNDARY_PREP_MINUTES * MIN - boundarySweepMs(300))
    expect(wait).toBeGreaterThan(0)
    expect(wait).toBeLessThan(BOUNDARY_PREP_MINUTES * MIN)
  })

  it('starts at once when there are too many to finish in time, and never before the prep job', () => {
    expect(boundaryStartDelayMs(100_000)).toBe(0)
    expect(boundaryStartDelayMs(0)).toBe(BOUNDARY_PREP_MINUTES * MIN)
  })
})

describe('who the closing sweep checks', () => {
  it('asks for the hot, racing and active claimed players that were not just checked, the most recently active last', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1, username: 'a', mode: 'main' }] })
    const rows = await selectBoundaryPlayers()
    expect(rows).toHaveLength(1)
    const [sql, params] = query.mock.calls[0]
    expect(sql).toContain('racing')
    expect(sql).toContain('claimed')
    expect(sql).toContain('ORDER BY seen ASC')
    expect(params[0]).toBeGreaterThan(0) // the hot window, in hours
    expect(params[2]).toBeGreaterThan(0) // not checked in the last few minutes
  })
})

describe('planning and running the closing sweep', () => {
  it('counts the players at 5:40 and runs the sweep, with more workers, when it is time', async () => {
    vi.useFakeTimers()
    const lock = { query: vi.fn().mockResolvedValue({ rows: [{ ok: true }] }), release: vi.fn() }
    connect.mockResolvedValue(lock)
    fetchHiscores.mockReset().mockResolvedValue({ stats: true })
    recordSnapshot.mockReset().mockResolvedValue({ saved: true })
    const roster = [{ id: 1, username: 'a', mode: 'main', claimed: false }, { id: 2, username: 'b', mode: 'main', claimed: true }]
    // count of tracked players, the roster when planning, the roster again when the sweep starts
    query.mockResolvedValueOnce({ rows: [{ n: 500 }] }).mockResolvedValueOnce({ rows: roster }).mockResolvedValueOnce({ rows: roster })
    const plan = await planBoundarySweep()
    expect(plan.players).toBe(2)
    expect(plan.waitMs).toBeGreaterThan(10 * MIN)
    expect(fetchHiscores).not.toHaveBeenCalled()
    // Nothing happens before it is time
    await vi.advanceTimersByTimeAsync(plan.waitMs - 1000)
    expect(fetchHiscores).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(10_000)
    await vi.runAllTimersAsync()
    expect(fetchHiscores).toHaveBeenCalledTimes(2)
    expect(recordSnapshot).toHaveBeenCalledTimes(2)
  })

  it('does not throw when it cannot plan', async () => {
    query.mockRejectedValueOnce(new Error('db down'))
    expect(await planBoundarySweep()).toBeNull()
  })
})
