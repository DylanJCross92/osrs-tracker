import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.hoisted(() => vi.fn())
vi.mock('../../server/src/db.js', () => ({ pool: { query } }))
const { getUserData, saveUserData } = await import('../../server/src/services/auth.service.js')

const iso = (m) => new Date(Date.now() + m * 60_000).toISOString()
const timer = (id, startM, endM) => ({ id, label: id, startedAt: iso(startM), endsAt: iso(endM) })
beforeEach(() => query.mockReset())

describe('the account data the devices share', () => {
  it('sends only the pieces asked for', async () => {
    query.mockResolvedValueOnce({ rows: [{ data: { tools: { value: {}, updatedAt: 'x' }, plans: { value: [], updatedAt: 'y' } } }] })
    expect(Object.keys(await getUserData(1, ['tools']))).toEqual(['tools'])
    query.mockResolvedValueOnce({ rows: [{ data: { tools: {}, plans: {} } }] })
    expect(Object.keys(await getUserData(1)).sort()).toEqual(['plans', 'tools'])
  })

  it('joins the tools a device sends with the ones the account has, so a timer from another device is not lost', async () => {
    const saved = { tools: { value: { timers: [timer('herbs', -5, 75)] }, updatedAt: iso(-5) } }
    query.mockResolvedValueOnce({ rows: [{ tools: saved.tools }] }) // the account's copy of the tools
    query.mockImplementationOnce(async (_sql, params) => ({ rows: [{ data: { tools: JSON.parse(params[1]).tools } }] }))
    const result = await saveUserData(1, { tools: { value: { timers: [timer('oak', -1, 160)] }, updatedAt: iso(0) } })
    expect(result.tools.value.timers.map((t) => t.id).sort()).toEqual(['herbs', 'oak'])
  })

  it('keeps a removal: a timer taken off on this device stays off', async () => {
    const saved = { tools: { value: { timers: [timer('herbs', -30, 50)] }, updatedAt: iso(-30) } }
    query.mockResolvedValueOnce({ rows: [{ tools: saved.tools }] })
    query.mockImplementationOnce(async (_sql, params) => ({ rows: [{ data: { tools: JSON.parse(params[1]).tools } }] }))
    const result = await saveUserData(1, { tools: { value: { timers: [], gone: { herbs: iso(-1) } }, updatedAt: iso(0) } })
    expect(result.tools.value.timers).toEqual([])
    expect(result.tools.value.gone.herbs).toBeTruthy()
  })
})
