// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

const sql = []
vi.mock('../../server/src/db.js', () => ({
  pool: {
    query: vi.fn(async (text) => {
      sql.push(String(text))
      return { rows: [{ unverified: 0, pending_claims: 0, active_week: 0 }] }
    }),
  },
}))

const { siteOverview } = await import('../../server/src/services/siteOverview.service.js')
const { COUNTED_PLAYER } = await import('../../server/src/services/stats.service.js')

describe('the admin overview counts tracked players by name', () => {
  it('uses the same count as Discover, so a name with a main and a Hardcore Worlds row is one player', async () => {
    await siteOverview(30)
    const total = sql.find((q) => q.includes("'players' AS key") && q.includes('count(*)::int AS n FROM players p WHERE'))
    expect(total, 'the total of tracked players').toBeTruthy()
    expect(total).toContain(COUNTED_PLAYER)
    const perDay = sql.find((q) => q.includes("'players' AS key") && q.includes('AS day'))
    expect(perDay, 'the players added each day').toContain(COUNTED_PLAYER)
  })
})
