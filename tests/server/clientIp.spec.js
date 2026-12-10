import { describe, expect, it, vi } from 'vitest'
import { clientIp } from '../../server/src/utils/clientIp.js'
import { rateLimit } from '../../server/src/utils/rateLimit.js'

const req = (visitor, proxy) => ({ get: (name) => (name === 'cf-connecting-ip' ? visitor : undefined), ip: proxy })
const call = (limiter, request) => {
  const next = vi.fn()
  const res = { set: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() }
  limiter(request, res, next)
  return next.mock.calls.length === 1
}

describe('the visitor behind Cloudflare', () => {
  it("is read from Cloudflare's header, or the request without one", () => {
    expect(clientIp(req('203.0.113.9', '172.68.1.1'))).toBe('203.0.113.9')
    expect(clientIp(req(undefined, '127.0.0.1'))).toBe('127.0.0.1')
  })

  it('is limited as one person, however the proxy address changes', () => {
    const limiter = rateLimit({ windowMs: 60_000, max: 2 })
    expect(call(limiter, req('203.0.113.9', '172.68.1.1'))).toBe(true)
    expect(call(limiter, req('203.0.113.9', '172.70.2.2'))).toBe(true)
    expect(call(limiter, req('203.0.113.9', '172.71.3.3'))).toBe(false)
  })

  it('is not held back by someone else arriving through the same proxy address', () => {
    const limiter = rateLimit({ windowMs: 60_000, max: 1 })
    expect(call(limiter, req('203.0.113.9', '172.68.1.1'))).toBe(true)
    expect(call(limiter, req('198.51.100.2', '172.68.1.1'))).toBe(true)
  })
})
