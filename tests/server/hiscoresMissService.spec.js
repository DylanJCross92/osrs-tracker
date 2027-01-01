// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

let row = { days: 0, since: null, at: null }
vi.mock('../../server/src/db.js', () => ({
  pool: { query: vi.fn(async (sql) => (String(sql).startsWith('SELECT') ? { rows: [row] } : { rows: [] })) },
}))
vi.mock('../../server/src/services/players.service.js', () => ({ updatePlayerInList: vi.fn(async () => {}) }))
const notify = vi.fn(async () => 1)
vi.mock('../../server/src/services/nameChangeNotice.service.js', () => ({ notifyNameMissing: (...a) => notify(...a) }))

const { recordNotFound } = await import('../../server/src/services/hiscoresMiss.service.js')

const at = (s) => new Date(s)

describe('the check that did not find a player', () => {
  beforeEach(() => notify.mockClear())

  it('tells the owner on the check that makes it three days in a row, not before and not after', async () => {
    row = { days: 1, since: at('2026-12-20T15:00:00Z'), at: at('2026-12-20T15:00:00Z') }
    await recordNotFound(5)
    expect(notify).not.toHaveBeenCalled()
    row = { days: 2, since: at('2026-12-20T15:00:00Z'), at: at('2026-12-21T15:00:00Z') }
    await recordNotFound(5)
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(5)
    row = { days: 3, since: at('2026-12-20T15:00:00Z'), at: at('2026-12-22T15:00:00Z') }
    await recordNotFound(5)
    expect(notify).toHaveBeenCalledTimes(1)
  })
})
