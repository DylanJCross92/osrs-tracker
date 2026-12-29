import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn() } }))
vi.mock('../../server/src/services/wiseOldMan.service.js', () => ({ streamWomHistory: vi.fn(), womHistoryConcurrency: () => 1 }))
vi.mock('../../server/src/services/milestones.service.js', () => ({ syncMilestonesSafe: vi.fn() }))
vi.mock('../../server/src/utils/womImport.js', async (original) => ({ ...(await original()), withAdvisoryLock: vi.fn(async (_pool, _space, _id, fn) => (await fn(), true)) }))

const { pool } = await import('../../server/src/db.js')
const { streamWomHistory } = await import('../../server/src/services/wiseOldMan.service.js')
const { resumeWomImports, stopWomImports, womQueueItems } = await import('../../server/src/services/players.service.js')

const FIRST_LIVE = new Date('2026-12-20T00:00:00Z')
const snap = (i) => ({ capturedAt: new Date(Date.UTC(2026, 11, 1, 0, i)), overall: { xp: 1, level: 1, rank: 1 }, skills: {} })

/** A database that answers the few questions a history import asks, and remembers what it was told. */
function database({ offset = 0, savedBefore = 0, resumable = [] } = {}) {
  const told = []
  pool.query.mockImplementation(async (sql, params) => {
    if (sql.includes('wom_import_background AS background')) return { rows: resumable }
    if (sql.includes('SELECT wom_import_status FROM players')) return { rows: [{ wom_import_status: 'pending' }] }
    if (sql.includes('SELECT captured_at FROM snapshots')) return { rows: [] }
    if (sql.includes('SELECT wom_import_offset')) return { rows: [{ wom_import_offset: offset }] }
    if (sql.includes('count(*)::int AS n FROM snapshots')) return { rows: [{ n: savedBefore }] }
    told.push([sql, params])
    return { rows: [], rowCount: 0 }
  })
  return told
}
const updates = (told, text) => told.filter(([sql]) => sql.includes(text))

beforeEach(() => vi.clearAllMocks())

describe('history imports across a restart', () => {
  it('puts a person\'s own player ahead of clan members when it looks for unfinished imports', async () => {
    database({ resumable: [{ id: 1, username: 'person', background: false, first_live: FIRST_LIVE }] })
    streamWomHistory.mockImplementation(async () => 0)
    await resumeWomImports()
    const [sql] = pool.query.mock.calls.find(([s]) => s.includes('wom_import_background AS background'))
    expect(sql).toContain('ORDER BY p.wom_import_background, p.id')
  })

  it('carries on from the page it had reached, counts what was already saved, and saves its place after every page', async () => {
    const told = database({ offset: 400, savedBefore: 400, resumable: [{ id: 7, username: 'zezima', background: true, first_live: FIRST_LIVE }] })
    streamWomHistory.mockImplementation(async (_name, onPage, opts) => {
      expect(opts.startOffset).toBe(400)
      await onPage([snap(1), snap(2)], { nextOffset: 600 })
      await onPage([], { nextOffset: 800 })
      return 2
    })
    await resumeWomImports()
    await vi.waitFor(() => expect(updates(told, "wom_import_status = 'done'")).toHaveLength(1))
    expect(updates(told, "wom_import_status = 'done'")[0][1]).toEqual([7, 402])
    expect(updates(told, 'SET wom_import_offset').map(([, p]) => p[1])).toEqual([600, 800])
    expect(updates(told, 'INSERT INTO snapshots')).toHaveLength(1)
  })

  it('on shutdown stops after the current page, leaves the import running with its place saved, and starts no other', async () => {
    const told = database({ resumable: [{ id: 8, username: 'lynx', background: false, first_live: FIRST_LIVE }, { id: 9, username: 'woox', background: false, first_live: FIRST_LIVE }] })
    let asked = false
    streamWomHistory.mockImplementation(async (name, onPage, opts) => {
      await onPage([snap(1)], { nextOffset: 200 })
      await new Promise((r) => setTimeout(r, 20))
      asked = true
      expect(opts.shouldStop()).toBe(true)
      return 1
    })
    await resumeWomImports()
    await vi.waitFor(() => expect(womQueueItems().some((i) => i.running)).toBe(true))
    const stopped = await stopWomImports(5_000)
    expect(asked).toBe(true)
    expect(stopped).toBe(true)
    expect(streamWomHistory).toHaveBeenCalledTimes(1) // the second player never started
    expect(updates(told, "wom_import_status = 'done'")).toHaveLength(0)
    expect(updates(told, 'SET wom_import_offset').map(([, p]) => p[1])).toEqual([200])
  })
})
