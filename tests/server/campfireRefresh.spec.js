import { afterEach, describe, expect, it, vi } from 'vitest'

const query = vi.hoisted(() => vi.fn())
const connect = vi.hoisted(() => vi.fn())
vi.mock('../../server/src/db.js', () => ({ pool: { query, connect } }))
vi.mock('../../server/src/services/osrsHiscores.service.js', () => ({ fetchHiscores: vi.fn(), HiscoresUnavailableError: class extends Error {}, PlayerNotFoundError: class extends Error {} }))
vi.mock('../../server/src/services/players.service.js', () => ({ recordSnapshot: vi.fn(), ensureHardcoreRow: vi.fn() }))
vi.mock('../../server/src/services/hardcore.service.js', () => ({ recordHardcoreMiss: vi.fn() }))
vi.mock('../../server/src/services/discover.service.js', () => ({ invalidateDiscoverCache: vi.fn(), getDiscover: vi.fn().mockResolvedValue({}) }))
vi.mock('../../server/src/services/home.service.js', () => ({ invalidateHomeCache: vi.fn() }))
vi.mock('../../server/src/services/campfires.service.js', () => ({ invalidateCampfires: vi.fn() }))

const { isSweeping, refreshCampfirePlayers, selectCampfirePlayers, syncAllPlayers } = await import('../../server/src/jobs/sync.js')
const { fetchHiscores } = await import('../../server/src/services/osrsHiscores.service.js')
const { recordSnapshot } = await import('../../server/src/services/players.service.js')
const { invalidateCampfires } = await import('../../server/src/services/campfires.service.js')

afterEach(() => vi.useRealTimers())

const players = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, username: `p${i + 1}`, mode: 'main', tier: 'hot', claimed: false }))

describe('bringing the campfire players up to date', () => {
  it('checks the visitor first, then the most recently active, leaving out anyone just checked', async () => {
    query.mockReset().mockResolvedValue({ rows: [] })
    await selectCampfirePlayers('Zed')
    const [sql, params] = query.mock.calls[0]
    expect(sql).toContain("interval '24 hours'")
    expect(sql).toContain('(lower(p.username) = lower($1)) DESC')
    expect(params[0]).toBe('Zed')
    expect(params[1]).toBeGreaterThan(0)
    expect(params[2]).toBe(300)
    // Capped before leaving out the just checked, or the next run would carry on down to everyone past the cap.
    expect(sql.indexOf('LIMIT $3')).toBeLessThan(sql.indexOf('p.last_checked_at <='))
  })

  it('runs once for everyone, gives way to a scheduled sweep, and does not start again straight away', async () => {
    vi.useFakeTimers()
    connect.mockResolvedValue({ query: vi.fn().mockResolvedValue({ rows: [{ ok: true }] }), release: vi.fn() })
    let hourly = false
    query.mockReset().mockImplementation(async (sql) => {
      if (sql.includes('COUNT(*)')) return { rows: [{ n: 30 }] }
      if (sql.includes('lower($1)')) return { rows: players }
      hourly = true
      return { rows: [players[0]] }
    })
    fetchHiscores.mockResolvedValue({})
    recordSnapshot.mockResolvedValue({ saved: true })

    expect(refreshCampfirePlayers()).toBe(true)
    expect(isSweeping()).toBe(true)
    expect(refreshCampfirePlayers()).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    const checked = fetchHiscores.mock.calls.length
    expect(checked).toBeGreaterThan(0)
    expect(checked).toBeLessThan(players.length)
    expect(invalidateCampfires).toHaveBeenCalled()

    const sweep = syncAllPlayers()
    await vi.advanceTimersByTimeAsync(10_000)
    const result = await sweep
    expect(hourly).toBe(true)
    expect(result.skipped).toBeUndefined()
    expect(result.checked).toBe(1)
    // The campfire run stopped where it was: only what was in hand, plus the hourly sweep's one player.
    expect(fetchHiscores.mock.calls.length).toBeLessThan(players.length)
    expect(isSweeping()).toBe(false)

    expect(refreshCampfirePlayers()).toBe(false)
    await vi.advanceTimersByTimeAsync(3 * 60_000)
    expect(refreshCampfirePlayers()).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(isSweeping()).toBe(false)
  })
})
