import { describe, it, expect, vi } from 'vitest'
import { listCache } from '../../server/src/utils/listCache.js'

const sort = (a, b) => b.xp - a.xp
const row = (id, xp) => ({ id, xp })

// A build that finishes when the test says so.
function slowBuild() {
  const waiting = []
  const build = vi.fn(() => new Promise((resolve, reject) => waiting.push({ resolve, reject })))
  return { build, waiting }
}

describe('listCache', () => {
  it('builds once for everyone asking at the same time, and keeps the result', async () => {
    const { build, waiting } = slowBuild()
    const cache = listCache({ build, sort })
    const asked = [cache.get(), cache.get(), cache.body()]
    expect(build).toHaveBeenCalledTimes(1)
    waiting[0].resolve([row(1, 5)])
    const [a, b, body] = await Promise.all(asked)
    expect(a).toBe(b)
    expect(JSON.parse(body.json)).toEqual([row(1, 5)])
    await cache.get()
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('serves an old copy while building the next, and waits only when it is far too old', async () => {
    let clock = 1000
    const { build, waiting } = slowBuild()
    const cache = listCache({ build, sort, ttl: 100, maxStale: 500, now: () => clock })
    const first = cache.get()
    waiting[0].resolve([row(1, 1)])
    await first

    clock += 200
    expect(await cache.get()).toEqual([row(1, 1)])
    expect(build).toHaveBeenCalledTimes(2)
    waiting[1].resolve([row(1, 2)])
    await Promise.resolve()
    await Promise.resolve()
    expect(await cache.get()).toEqual([row(1, 2)])

    clock += 1000
    const late = cache.get()
    waiting[2].resolve([row(1, 3)])
    expect(await late).toEqual([row(1, 3)])
  })

  it('swaps in a changed or new row, in order, with a new ETag', async () => {
    const cache = listCache({ build: async () => [row(1, 9), row(2, 5)], sort })
    const before = await cache.body()
    expect(await cache.body()).toBe(before)
    cache.patch([row(2, 20), row(3, 1)])
    expect(await cache.get()).toEqual([row(2, 20), row(1, 9), row(3, 1)])
    const after = await cache.body()
    expect(after.etag).not.toBe(before.etag)
    expect(JSON.parse(after.json)).toHaveLength(3)
  })

  it('keeps a row changed while a build was running', async () => {
    const { build, waiting } = slowBuild()
    const cache = listCache({ build, sort })
    const asked = cache.get()
    cache.patch([row(7, 100)])
    waiting[0].resolve([row(1, 1)]) // read before the new player was saved
    expect(await asked).toEqual([row(7, 100), row(1, 1)])
  })

  it('tries again after a build fails, and keeps the old copy meanwhile', async () => {
    let clock = 1000
    const errors = []
    const { build, waiting } = slowBuild()
    const cache = listCache({ build, sort, ttl: 100, maxStale: 500, now: () => clock, onError: (e) => errors.push(e.message) })
    expect(cache.inUse()).toBe(false)
    const first = cache.get()
    expect(cache.inUse()).toBe(true)
    waiting[0].reject(new Error('down'))
    await expect(first).rejects.toThrow('down')
    const second = cache.get()
    waiting[1].resolve([row(1, 1)])
    await second
    clock += 200
    expect(await cache.get()).toEqual([row(1, 1)])
    waiting[2].reject(new Error('down again'))
    await new Promise((r) => setTimeout(r, 0))
    expect(errors).toEqual(['down again'])
    expect(await cache.get()).toEqual([row(1, 1)])
  })
})
