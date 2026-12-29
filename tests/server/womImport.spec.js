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
  it('lets a priority job pass the ones waiting, but never interrupts the running one or an earlier priority job', async () => {
    const q = serialQueue()
    const log = []
    const job = (name, ms = 1) => async () => {
      log.push(`start ${name}`)
      await new Promise((r) => setTimeout(r, ms))
    }
    await Promise.all([
      q.add(job('clan-1', 20)),
      q.add(job('clan-2')),
      q.add(job('clan-3')),
      q.add(job('person-1'), { priority: true }),
      q.add(job('person-2'), { priority: true }),
    ])
    expect(log).toEqual(['start clan-1', 'start person-1', 'start person-2', 'start clan-2', 'start clan-3'])
  })
  it('lists the unfinished jobs in the order they will run, with what each was added with', async () => {
    const q = serialQueue()
    const gate = []
    const hold = () => new Promise((r) => gate.push(r))
    const first = q.add(hold, { meta: { who: 'clan-1' } })
    q.add(async () => {}, { meta: { who: 'clan-2' } })
    q.add(async () => {}, { priority: true, meta: { who: 'person-1' } })
    expect(q.items().map((i) => [i.meta.who, i.running, i.priority])).toEqual([['clan-1', true, false], ['person-1', false, true], ['clan-2', false, false]])
    gate[0]()
    await first
    await Promise.resolve()
    expect(q.items().some((i) => i.meta.who === 'clan-1')).toBe(false)
  })
  it('runs a few at once when it is allowed to, never more, and still lets a priority job go first', async () => {
    const q = serialQueue({ concurrency: 3 })
    const log = []
    let busy = 0
    let most = 0
    const gates = []
    const job = (name, hold = false) => async () => {
      busy++
      most = Math.max(most, busy)
      log.push(name)
      if (hold) await new Promise((r) => gates.push(r))
      busy--
    }
    const all = [q.add(job('a', true)), q.add(job('b', true)), q.add(job('c', true)), q.add(job('d')), q.add(job('e')), q.add(job('vip'), { priority: true })]
    await Promise.resolve()
    expect(q.items().filter((i) => i.running)).toHaveLength(3)
    expect(q.waiting).toBe(6)
    expect(log).toEqual(['a', 'b', 'c'])
    gates.forEach((g) => g())
    await Promise.all(all)
    expect(most).toBe(3)
    expect(log.slice(3)).toEqual(['vip', 'd', 'e'])
    expect(q.waiting).toBe(0)
  })
  it('counts waiting jobs, the running one included', async () => {
    const q = serialQueue()
    const a = q.add(() => new Promise((r) => setTimeout(r, 5)))
    const b = q.add(async () => {}, { priority: true })
    expect(q.waiting).toBe(2)
    await Promise.all([a, b])
    expect(q.waiting).toBe(0)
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
