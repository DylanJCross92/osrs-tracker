// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { staleCache } from '../../server/src/utils/staleCache.js'

function setup(opts = {}) {
  let t = 0
  let builds = 0
  const gates = []
  const get = staleCache({
    ttl: 100,
    maxStale: 1000,
    now: () => t,
    build: () => new Promise((resolve, reject) => gates.push({ resolve: () => resolve(++builds), reject })),
    ...opts,
  })
  return { get, gates, advance: (ms) => (t += ms), builds: () => builds }
}

describe('staleCache', () => {
  it('shares one build between everyone waiting for the first value', async () => {
    const { get, gates } = setup()
    const a = get()
    const b = get()
    expect(gates).toHaveLength(1)
    gates[0].resolve()
    expect(await a).toBe(1)
    expect(await b).toBe(1)
  })

  it('hands out a fresh value without building again', async () => {
    const { get, gates, advance } = setup()
    const first = get()
    gates[0].resolve()
    await first
    advance(50)
    expect(await get()).toBe(1)
    expect(gates).toHaveLength(1)
  })

  it('hands out an old value at once while a new one is built, then the new one', async () => {
    const { get, gates, advance } = setup()
    const first = get()
    gates[0].resolve()
    await first
    advance(500)
    expect(await get()).toBe(1)
    expect(await get()).toBe(1)
    expect(gates).toHaveLength(2)
    gates[1].resolve()
    await new Promise((r) => setTimeout(r))
    expect(await get()).toBe(2)
  })

  it('makes the caller wait once the value is too old', async () => {
    const { get, gates, advance } = setup()
    const first = get()
    gates[0].resolve()
    await first
    advance(5000)
    let done = false
    const next = get().then((v) => ((done = true), v))
    await new Promise((r) => setTimeout(r))
    expect(done).toBe(false)
    gates[1].resolve()
    expect(await next).toBe(2)
  })

  it('keeps the old value when a background build fails, and reports it', async () => {
    const errors = []
    const { get, gates, advance } = setup({ onError: (e) => errors.push(e.message) })
    const first = get()
    gates[0].resolve()
    await first
    advance(500)
    expect(await get()).toBe(1)
    gates[1].reject(new Error('db down'))
    await new Promise((r) => setTimeout(r))
    expect(errors).toEqual(['db down'])
    expect(await get()).toBe(1)
  })
})
