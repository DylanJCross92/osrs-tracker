import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/wiseOldMan.service.js', () => ({ fetchWomGroup: vi.fn() }))
vi.mock('../../server/src/services/players.service.js', () => ({ getPlayerByUsername: vi.fn() }))
vi.mock('../../server/src/services/clans.service.js', () => {
  class ClanError extends Error {
    constructor(message, status = 400) {
      super(message)
      this.status = status
    }
  }
  return { ClanError, addMember: vi.fn(), clanBySlug: vi.fn(), createClan: vi.fn(), memberCount: vi.fn(), resolvePlayer: vi.fn() }
})

const { pool } = await import('../../server/src/db.js')
const { getPlayerByUsername } = await import('../../server/src/services/players.service.js')
const { addMember, memberCount, resolvePlayer, ClanError } = await import('../../server/src/services/clans.service.js')
const { processClanImports } = await import('../../server/src/services/clanImport.service.js')

const members = (n) => Array.from({ length: n }, (_, i) => ({ rsn: `player ${i}`, role: 'member' }))
function setup(pending, { clanSize = 0 } = {}) {
  const writes = []
  pool.query.mockImplementation(async (sql, params) => {
    if (sql.includes("FROM clan_imports WHERE status = 'running'")) return { rows: [{ id: 1, clan_id: 7, pending, skipped: [], added: 0, created_at: new Date() }] }
    if (sql.includes('FROM clans WHERE id')) return { rows: [{ id: 7 }] }
    writes.push([sql, params])
    return { rows: [] }
  })
  let size = clanSize
  memberCount.mockImplementation(async () => size)
  addMember.mockImplementation(async () => {
    size++
  })
  return writes
}

beforeEach(() => {
  vi.clearAllMocks()
  getPlayerByUsername.mockResolvedValue({ id: 1 })
})

describe('adding the members of an imported clan', () => {
  it('works through everyone, a few at a time', async () => {
    const writes = setup(members(12))
    let busy = 0
    let most = 0
    getPlayerByUsername.mockResolvedValue(null)
    resolvePlayer.mockImplementation(async () => {
      busy++
      most = Math.max(most, busy)
      await new Promise((r) => setTimeout(r, 5))
      busy--
      return { id: 1 }
    })
    await processClanImports(60_000)
    expect(addMember).toHaveBeenCalledTimes(12)
    expect(most).toBe(3)
    const last = writes.filter(([sql]) => sql.includes('UPDATE clan_imports SET status')).at(-1)
    expect(last[0]).toContain("'done'")
  }, 20_000)
  it('never takes a clan past its limit, even with several at once', async () => {
    setup(members(10), { clanSize: 498 })
    await processClanImports(60_000)
    expect(addMember).toHaveBeenCalledTimes(2)
  })
  it('skips a name the hiscores do not have, and carries on with the rest', async () => {
    const writes = setup(members(4))
    getPlayerByUsername.mockResolvedValue(null)
    resolvePlayer.mockImplementation(async (name) => {
      if (name === 'player 1') throw new ClanError('missing', 404)
      return { id: 1 }
    })
    await processClanImports(60_000)
    expect(addMember).toHaveBeenCalledTimes(3)
    const saved = writes.filter(([sql]) => sql.startsWith('UPDATE clan_imports SET pending')).at(-1)
    expect(JSON.parse(saved[1][2])).toEqual([{ name: 'player 1', reason: 'Not found on the OSRS hiscores (renamed, banned or never ranked)' }])
    expect(saved[1][3]).toBe(3)
  }, 20_000)
  it('stops for this pass when the hiscores are not answering, and leaves the rest to try again', async () => {
    const writes = setup(members(9))
    getPlayerByUsername.mockResolvedValue(null)
    resolvePlayer.mockRejectedValue(new ClanError('down', 503))
    await processClanImports(60_000)
    expect(addMember).not.toHaveBeenCalled()
    expect(writes.some(([sql]) => sql.includes("status = 'done'"))).toBe(false)
  })
})
