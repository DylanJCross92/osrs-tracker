import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/players.service.js', () => ({ womQueueItems: vi.fn() }))
vi.mock('../../server/src/services/wiseOldMan.service.js', () => ({ womAllowance: vi.fn() }))

const { pool } = await import('../../server/src/db.js')
const { womQueueItems } = await import('../../server/src/services/players.service.js')
const { womAllowance } = await import('../../server/src/services/wiseOldMan.service.js')
const { womImportsOverview } = await import('../../server/src/services/womImports.service.js')

const item = (playerId, username, extra = {}) => ({ playerId, username, background: false, queuedAt: 1_000_000, startedAt: null, snapshots: 0, running: false, ...extra })

beforeEach(() => {
  pool.query.mockReset()
  womAllowance.mockReturnValue({ keyed: false, minute: 3, hour: 40, day: 400, limits: { minute: 18, hour: 440, day: 2800 } })
})

describe('the Wise Old Man imports overview', () => {
  it('tells the running player, who waits and for whom, and the clan imports', async () => {
    womQueueItems.mockReturnValue([
      item(1, 'zezima', { running: true, startedAt: 2_000_000, snapshots: 600 }),
      item(2, 'newbie'),
      item(3, 'clanmate', { background: true }),
      item(4, 'clanmate two', { background: true }),
    ])
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 1, username: 'zezima', display_name: 'Zezima' }, { id: 2, username: 'newbie', display_name: null }] })
      .mockResolvedValueOnce({ rows: [{ id: 3, name: 'Big Clan', slug: 'big-clan' }, { id: 4, name: 'Big Clan', slug: 'big-clan' }] })
      .mockResolvedValueOnce({ rows: [{ status: 'pending', n: 3 }, { status: 'running', n: 1 }, { status: 'failed', n: 2 }] })
      .mockResolvedValueOnce({ rows: [{ id: 9, status: 'running', total: 500, added: 120, remaining: 380, skipped: 4, name: 'Big Clan', slug: 'big-clan', historyFilling: 117 }] })
    const out = await womImportsOverview()
    expect(out.history.running).toHaveLength(1)
    expect(out.history.running[0]).toMatchObject({ playerId: 1, displayName: 'Zezima', lane: 'person', snapshots: 600 })
    expect(out.history.running[0].startedAt).toBe(new Date(2_000_000).toISOString())
    expect(out.history.waiting.map((w) => [w.displayName, w.lane])).toEqual([['newbie', 'person'], ['clanmate', 'clan'], ['clanmate two', 'clan']])
    expect(out.history.waiting[1].clan).toEqual({ name: 'Big Clan', slug: 'big-clan' })
    expect(out.history.waiting[0].clan).toBeNull()
    expect(out.history.waitingByClan).toEqual([{ name: 'Big Clan', slug: 'big-clan', n: 2 }])
    expect(out.history).toMatchObject({ waitingTotal: 3, waitingForPeople: 1, waitingForClans: 2, unfinished: 4, failed: 2 })
    expect(out.clanImports).toHaveLength(1)
    expect(out.allowance.hour).toBe(40)
  })
  it('lists every player being fetched at once, oldest first, and counts only the rest as waiting', async () => {
    womQueueItems.mockReturnValue([item(1, 'a', { running: true, startedAt: 1 }), item(2, 'b', { running: true, startedAt: 2 }), item(3, 'c', { running: true, startedAt: 3 }), item(4, 'd')])
    pool.query.mockResolvedValue({ rows: [] })
    const out = await womImportsOverview()
    expect(out.history.running.map((r) => r.username)).toEqual(['a', 'b', 'c'])
    expect(out.history.waiting.map((w) => w.username)).toEqual(['d'])
    expect(out.history.waitingTotal).toBe(1)
  })
  it('sends the whole line, so the page can filter it, and caps only an absurdly long one', async () => {
    womQueueItems.mockReturnValue(Array.from({ length: 500 }, (_, i) => item(i + 1, `p${i}`, { background: true })))
    pool.query.mockResolvedValue({ rows: [] })
    const out = await womImportsOverview()
    expect(out.history.waiting).toHaveLength(500)
    expect(out.history.waitingTotal).toBe(500)
    expect(out.history.running).toEqual([])
    womQueueItems.mockReturnValue(Array.from({ length: 1600 }, (_, i) => item(i + 1, `p${i}`, { background: true })))
    const big = await womImportsOverview()
    expect(big.history.waiting).toHaveLength(1500)
    expect(big.history.waitingTotal).toBe(1600)
  })
  it('is quiet when nothing is going on', async () => {
    womQueueItems.mockReturnValue([])
    pool.query.mockResolvedValue({ rows: [] })
    const out = await womImportsOverview()
    expect(out.history).toMatchObject({ running: [], waiting: [], waitingTotal: 0, unfinished: 0, failed: 0 })
    expect(out.clanImports).toEqual([])
  })
})
