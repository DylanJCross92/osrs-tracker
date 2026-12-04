import { describe, it, expect, vi, beforeEach } from 'vitest'
import { claimsRouter } from '../../server/src/routes/claims.routes.js'
import { addNotification } from '../../server/src/services/inbox.service.js'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/inbox.service.js', () => ({ addNotification: vi.fn(async () => true) }))
vi.mock('../../server/src/services/claims.service.js', () => ({
  ClaimError: class extends Error {},
  claimContact: () => 'Dylanz297',
  grantProvisional: vi.fn(async () => ({ id: 5, userId: 9, code: 'WXY234', provisionalUntil: new Date('2026-12-07T11:02:00Z'), player: { username: 'abcdefghijkl', displayName: 'Abcdefghijkl' } })),
}))

/** Runs the route's own handler (after the sign-in checks) and returns what it answered with. */
async function grant() {
  const route = claimsRouter.stack.find((l) => l.route?.path === '/admin/claims/:id/grant').route
  const res = { json: vi.fn() }
  await route.stack.at(-1).handle({ user: { id: 1 }, params: { id: '5' } }, res, (err) => { throw err })
  return res.json.mock.calls[0][0]
}

describe('giving temporary access to a profile', () => {
  beforeEach(() => addNotification.mockClear())

  it('tells the claimant their code, what to do with it and when access ends', async () => {
    await grant()
    const [userId, notice] = addNotification.mock.calls[0]
    expect(userId).toBe(9)
    expect(notice.text).toBe('Your code is WXY234. Send it in game to Dylanz297 from Abcdefghijkl to keep the profile. Your access for now ends Mon, Dec 7, 11:02 AM UTC.')
    // A longer notice would be cut off in the inbox.
    expect(notice.text.length).toBeLessThanOrEqual(200)
  })

  it('keeps the code out of what the owner gets back', async () => {
    expect(JSON.stringify(await grant())).not.toContain('WXY234')
  })
})
