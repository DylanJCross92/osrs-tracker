import { describe, it, expect } from 'vitest'
import { newRows, serialQueue } from '../../server/src/utils/womImport.js'

const snap = (iso) => ({ capturedAt: new Date(iso), overall: { xp: 1, level: 1, rank: null }, skills: {} })

describe('newRows', () => {
  const before = new Date('2026-06-01T00:00:00Z').getTime()
  it('keeps only snapshots before the first live one and not already saved', () => {
    const seen = new Set([new Date('2026-01-02T00:00:00Z').getTime()])
    const page = [snap('2026-07-01T00:00:00Z'), snap('2026-01-03T00:00:00Z'), snap('2026-01-02T00:00:00Z')]
    expect(newRows(page, before, seen).map((s) => s.capturedAt.toISOString())).toEqual(['2026-01-03T00:00:00.000Z'])
  })
  it('does not return a time twice, within a page or across pages', () => {
    const seen = new Set()
    expect(newRows([snap('2026-01-01T00:00:00Z'), snap('2026-01-01T00:00:00Z')], before, seen)).toHaveLength(1)
    expect(newRows([snap('2026-01-01T00:00:00Z')], before, seen)).toHaveLength(0)
  })
})

describe('serialQueue', () => {
  it('runs jobs one at a time, in order', async () => {
    const q = serialQueue()
    const log = []
    let running = 0
    let most = 0
    const job = (name, ms) => async () => {
      running++
      most = Math.max(most, running)
      log.push(`start ${name}`)
      await new Promise((r) => setTimeout(r, ms))
      log.push(`end ${name}`)
      running--
    }
    await Promise.all([q.add(job('a', 20)), q.add(job('b', 1)), q.add(job('c', 1))])
    expect(most).toBe(1)
    expect(log).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c'])
  })
  it('carries on after a job fails', async () => {
    const q = serialQueue()
    const bad = q.add(async () => {
      throw new Error('no')
    })
    const good = q.add(async () => 'ok')
    await expect(bad).rejects.toThrow('no')
    await expect(good).resolves.toBe('ok')
    expect(q.waiting).toBe(0)
  })
})
