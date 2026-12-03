import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { withAdvisoryLock } from '../../server/src/utils/womImport.js'
import { retryOnClash } from '../../server/src/utils/retryOnClash.js'

// A pool with one pretend connection; `free` says whether the lock can be taken.
function fakePool({ free = true, unlockFails = false } = {}) {
  const client = new EventEmitter()
  client.query = vi.fn(async (sql) => {
    if (sql.includes('pg_advisory_unlock') && unlockFails) throw new Error('gone')
    return { rows: [{ ok: free }] }
  })
  client.release = vi.fn()
  return { client, connect: async () => client }
}

describe('withAdvisoryLock', () => {
  it('runs the work while holding the lock, then gives it back', async () => {
    const pool = fakePool()
    const work = vi.fn()
    expect(await withAdvisoryLock(pool, 1, 7, work)).toBe(true)
    expect(work).toHaveBeenCalledTimes(1)
    expect(pool.client.query.mock.calls.map((c) => c[1])).toEqual([[1, 7], [1, 7]])
    expect(pool.client.release).toHaveBeenCalledWith(undefined)
    expect(pool.client.listenerCount('error')).toBe(0)
  })

  it('leaves the work alone when another server holds the lock', async () => {
    const pool = fakePool({ free: false })
    const work = vi.fn()
    expect(await withAdvisoryLock(pool, 1, 7, work)).toBe(false)
    expect(work).not.toHaveBeenCalled()
    expect(pool.client.release).toHaveBeenCalledTimes(1)
  })

  it('gives the lock back when the work fails', async () => {
    const pool = fakePool()
    await expect(withAdvisoryLock(pool, 1, 7, async () => { throw new Error('no') })).rejects.toThrow('no')
    expect(pool.client.query).toHaveBeenCalledTimes(2)
    expect(pool.client.release).toHaveBeenCalledTimes(1)
  })

  it('survives its connection dropping, and throws that connection away', async () => {
    const pool = fakePool({ unlockFails: true })
    await withAdvisoryLock(pool, 1, 7, async () => pool.client.emit('error', new Error('dropped')))
    expect(pool.client.release.mock.calls[0][0]).toBeInstanceOf(Error)
  })
})

describe('retryOnClash', () => {
  const clash = () => Object.assign(new Error('deadlock detected'), { code: '40P01' })
  const quiet = { sleep: vi.fn(), log: () => {} }

  it('sends it again after a deadlock', async () => {
    const fn = vi.fn().mockRejectedValueOnce(clash()).mockResolvedValue('done')
    expect(await retryOnClash(fn, quiet)).toBe('done')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('gives up after the last attempt', async () => {
    const fn = vi.fn().mockRejectedValue(clash())
    await expect(retryOnClash(fn, { ...quiet, attempts: 3 })).rejects.toThrow('deadlock')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('does not repeat a real mistake', async () => {
    const fn = vi.fn().mockRejectedValue(Object.assign(new Error('syntax error'), { code: '42601' }))
    await expect(retryOnClash(fn, quiet)).rejects.toThrow('syntax')
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
