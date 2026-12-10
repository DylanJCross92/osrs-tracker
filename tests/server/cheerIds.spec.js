import { describe, expect, it, vi } from 'vitest'

vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
const { cheerIds, visitorHash } = await import('../../server/src/services/milestones.service.js')

const req = (headers, ip, user) => ({ get: (name) => headers[name], ip, user })

describe('who is congratulating', () => {
  it('stays the same person when the proxy address changes', () => {
    const header = { 'cf-connecting-ip': '203.0.113.9' }
    expect(cheerIds(req(header, '172.68.1.1'))).toEqual(cheerIds(req(header, '172.70.9.9')))
    expect(cheerIds(req(header, '172.68.1.1'))).toEqual([visitorHash('203.0.113.9')])
  })

  it('uses the request address where there is no proxy header', () => {
    expect(cheerIds(req({}, '127.0.0.1'))).toEqual([visitorHash('127.0.0.1')])
  })

  it('counts a signed-in account first, so a new address does not give it another go', () => {
    const home = cheerIds(req({ 'cf-connecting-ip': '203.0.113.9' }, 'x', { id: 7 }))
    const away = cheerIds(req({ 'cf-connecting-ip': '198.51.100.2' }, 'x', { id: 7 }))
    expect(home[0]).toBe(away[0])
    expect(home).toHaveLength(2)
  })
})
