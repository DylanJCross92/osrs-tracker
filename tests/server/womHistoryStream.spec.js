import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { streamWomHistory } from '../../server/src/services/wiseOldMan.service.js'

const snap = (i) => ({ createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), data: { skills: { overall: { level: 1000, experience: 1000 + i, rank: 5 } } } })
const page = (n, from = 0) => Array.from({ length: n }, (_, i) => snap(from + i))
const answer = (body) => ({ ok: true, status: 200, json: async () => body })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn())
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function run(promise) {
  let out
  promise.then((v) => (out = v))
  await vi.advanceTimersByTimeAsync(30_000)
  return out
}

describe('walking a player\'s Wise Old Man history', () => {
  it('starts at the offset it is given, and tells each page where the next one begins', async () => {
    fetch.mockResolvedValueOnce(answer(page(200))).mockResolvedValueOnce(answer(page(50)))
    const places = []
    const seen = await run(streamWomHistory('zezima', async (rows, { nextOffset }) => places.push([rows.length, nextOffset]), { startOffset: 400 }))
    expect(fetch.mock.calls[0][0]).toContain('offset=400')
    expect(fetch.mock.calls[1][0]).toContain('offset=600')
    expect(places).toEqual([[200, 600], [50, 800]])
    expect(seen).toBe(250)
  })
  it('stops between pages when asked to, without fetching the next one', async () => {
    fetch.mockResolvedValue(answer(page(200)))
    let stop = false
    const seen = await run(streamWomHistory('zezima', async () => { stop = true }, { shouldStop: () => stop }))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(seen).toBe(200)
  })
  it('does nothing at all when it is told to stop before the first page', async () => {
    const seen = await run(streamWomHistory('zezima', async () => {}, { shouldStop: () => true }))
    expect(fetch).not.toHaveBeenCalled()
    expect(seen).toBe(0)
  })
})
