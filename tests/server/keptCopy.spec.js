import { describe, it, expect, vi } from 'vitest'
import { keptCopy } from '../../server/src/utils/keptCopy.js'

// A build that finishes when the test says so.
function slowBuild() {
  const waiting = []
  const build = vi.fn(() => new Promise((resolve, reject) => waiting.push({ resolve, reject })))
  return { build, waiting }
}
const settle = () => new Promise((r) => setTimeout(r, 0))

async function started(options) {
  let clock = 1_000_000
  const slow = slowBuild()
  const copy = keptCopy({ ttl: 45_000, minGap: 15_000, now: () => clock, ...options })
  const first = copy.get(slow.build)
  await settle()
  slow.waiting[0].resolve('one')
  expect(await first).toBe('one')
  return { copy, ...slow, later: (ms) => (clock += ms) }
}

describe('keptCopy', () => {
  it('answers at once with the old copy after a change, and has the new one next time', async () => {
    const { copy, build, waiting, later } = await started()
    later(20_000)
    copy.expire()
    expect(await copy.get(build)).toBe('one')
    expect(await copy.get(build)).toBe('one')
    await settle()
    expect(build).toHaveBeenCalledTimes(2)
    waiting[1].resolve('two')
    await settle()
    expect(await copy.get(build)).toBe('two')
  })

  it('does not rebuild again straight after the last build, however many changes arrive', async () => {
    const { copy, build, later } = await started()
    later(5_000)
    copy.expire()
    expect(await copy.get(build)).toBe('one')
    await settle()
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('rebuilds once more when a change arrived during a build', async () => {
    const { copy, build, waiting, later } = await started()
    later(60_000)
    await copy.get(build)
    await settle()
    copy.expire()
    waiting[1].resolve('two')
    await settle()
    later(20_000)
    expect(await copy.get(build)).toBe('two')
    await settle()
    expect(build).toHaveBeenCalledTimes(3)
  })

  it('lets another background build wait for the newest copy', async () => {
    const { copy, build, waiting, later } = await started()
    later(1_000)
    copy.expire()
    const newest = copy.get(build, { wait: true })
    await settle()
    waiting[1].resolve('two')
    expect(await newest).toBe('two')
  })

  it('makes a request wait only when the copy is far too old', async () => {
    const { copy, build, waiting, later } = await started({ maxStale: 600_000 })
    later(700_000)
    const next = copy.get(build)
    await settle()
    waiting[1].resolve('two')
    expect(await next).toBe('two')
  })

  it('keeps the old copy when a rebuild fails, and tries again', async () => {
    const errors = []
    const { copy, build, waiting, later } = await started({ onError: (e) => errors.push(e.message) })
    later(60_000)
    expect(await copy.get(build)).toBe('one')
    await settle()
    waiting[1].reject(new Error('down'))
    await settle()
    expect(errors).toEqual(['down'])
    expect(await copy.get(build)).toBe('one')
    await settle()
    expect(build).toHaveBeenCalledTimes(3)
  })
})
