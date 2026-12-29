import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/claims.service.js', () => ({ countPending: vi.fn(async () => 0) }))
vi.mock('../../server/src/services/clans.service.js', () => ({ pendingRequestCounts: vi.fn(async () => []), pendingRequestsFor: vi.fn(async () => []) }))

const { pool } = await import('../../server/src/db.js')
const { getNotifications } = await import('../../server/src/services/notifications.service.js')
const { listInbox, unreadCount, readClaimPings } = await import('../../server/src/services/inbox.service.js')

beforeEach(() => pool.query.mockReset())

describe('a claim and its "online now" ping', () => {
  it('are one line: the waiting claim says its player is online', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 7, created_at: new Date(), username: 'pixelpiratex', display_name: 'pixelpiratex' }, { id: 8, created_at: new Date(), username: 'other', display_name: 'other' }] }) // pending claims
      .mockResolvedValueOnce({ rows: [{ claim_id: '7' }] }) // unread pings
      .mockResolvedValueOnce({ rows: [] }) // the admin's own claims
      .mockResolvedValueOnce({ rows: [{ n: 0 }] }) // unread inbox
    const out = await getNotifications({ id: 1, roles: ['admin'] })
    const claims = out.items.filter((i) => i.type === 'claims_waiting')
    expect(claims).toHaveLength(2)
    expect(claims[0]).toMatchObject({ claimId: 7, online: true, text: 'pixelpiratex is online now, waiting to send their claim code' })
    expect(claims[1]).toMatchObject({ claimId: 8, online: false, text: 'other profile claim waiting' })
    expect(out.total).toBe(2)
  })

  it('keeps the pings out of the inbox and its unread number', async () => {
    pool.query.mockResolvedValue({ rows: [{ n: 0 }] })
    await listInbox(1)
    await unreadCount(1)
    for (const [sql] of pool.query.mock.calls) expect(sql).toMatch(/dedupe_key NOT LIKE 'claim-ping:%'/)
  })

  it('are all marked read for one claim, and only that claim', async () => {
    pool.query.mockResolvedValue({ rows: [] })
    await readClaimPings(1, '7')
    expect(pool.query.mock.calls[0][1]).toEqual([1, 'claim-ping:7:%'])
    pool.query.mockClear()
    await readClaimPings(1, 'x; DROP')
    expect(pool.query).not.toHaveBeenCalled()
  })
})
