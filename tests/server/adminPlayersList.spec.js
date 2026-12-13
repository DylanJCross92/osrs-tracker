import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '../../server/src/db.js'
import { listAllPlayers } from '../../server/src/services/playerMerge.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(), connect: vi.fn() } }))
const row = { id: 1, username: 'a', display_name: 'A', mode: 'main', created_at: 'd1', last_checked_at: 'd2', overall_level: 110, overall_xp: '5000', first_level: 100, first_xp: '3000' }

describe('Player Management list', () => {
  beforeEach(() => vi.clearAllMocks())

  const list = async (rows) => {
    pool.query.mockResolvedValueOnce({ rows: [{ n: rows.length }] }).mockResolvedValueOnce({ rows })
    return (await listAllPlayers()).players
  }

  it('says what each player gained since joining, and when they were last checked', async () => {
    const [p] = await list([row])
    expect(p).toMatchObject({ xpGained: 2000, levelsGained: 10, checked: 'd2' })
    // Imported history is older than the day the player was added, so it is not where the count starts.
    expect(pool.query.mock.calls[1][0]).toMatch(/captured_at >= p\.created_at/)
  })

  it('can keep to the claimed players, counting them the same way', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ n: 0 }] }).mockResolvedValueOnce({ rows: [] })
    await listAllPlayers({ claimed: true })
    for (const [sql] of pool.query.mock.calls) expect(sql).toMatch(/WHERE .*EXISTS \(SELECT 1 FROM profile_claims.*?c\.status = 'verified'\)/s)
  })

  it('leaves the gain out until the hiscores have been read', async () => {
    const [p] = await list([{ ...row, first_level: null, first_xp: null }])
    expect(p).toMatchObject({ xpGained: null, levelsGained: null })
  })
})
