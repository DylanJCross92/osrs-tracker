import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/players.service.js', () => ({ womQueueItems: vi.fn() }))
vi.mock('../../server/src/services/wiseOldMan.service.js', () => ({ womAllowance: vi.fn() }))
vi.mock('../../server/src/services/workerState.service.js', () => ({ readWorkerImports: vi.fn() }))

const { pool } = await import('../../server/src/db.js')
const { womQueueItems } = await import('../../server/src/services/players.service.js')
const { womAllowance } = await import('../../server/src/services/wiseOldMan.service.js')
const { readWorkerImports } = await import('../../server/src/services/workerState.service.js')
const { womImportsOverview } = await import('../../server/src/services/womImports.service.js')

const item = (playerId, username, extra = {}) => ({ playerId, username, background: false, queuedAt: 1_000_000, startedAt: null, snapshots: 0, running: false, ...extra })
const own = { keyed: false, minute: 1, hour: 1, day: 1, limits: {} }
const theirs = { keyed: true, minute: 40, hour: 400, day: 4000, limits: {} }

beforeEach(() => {
  pool.query.mockReset()
  pool.query.mockResolvedValue({ rows: [] })
  womAllowance.mockReturnValue(own)
  womQueueItems.mockReturnValue([item(1, 'person', { running: true, startedAt: 2_000_000 })])
  readWorkerImports.mockReset()
})
afterEach(() => delete process.env.TICKGAINS_ROLE)

describe('the imports overview when the jobs run on a worker', () => {
  it('on the web service adds the imports the worker is running, and uses the worker\'s allowance', async () => {
    process.env.TICKGAINS_ROLE = 'web'
    readWorkerImports.mockResolvedValue({ queue: [item(2, 'clanmate', { background: true, running: true, startedAt: 2_500_000 }), item(1, 'person')], allowance: theirs })
    const out = await womImportsOverview()
    expect(out.history.running.map((r) => r.username).sort()).toEqual(['clanmate', 'person'])
    expect(out.allowance).toEqual(theirs)
  })

  it('falls back to its own list when the worker has left no recent note', async () => {
    process.env.TICKGAINS_ROLE = 'web'
    readWorkerImports.mockResolvedValue(null)
    const out = await womImportsOverview()
    expect(out.history.running.map((r) => r.username)).toEqual(['person'])
    expect(out.allowance).toEqual(own)
  })

  it('on a server that does everything never asks for a worker note', async () => {
    await womImportsOverview()
    expect(readWorkerImports).not.toHaveBeenCalled()
  })
})
