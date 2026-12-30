// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { discoverTop, partBody, withTrackedCounts } from '../../server/src/utils/discoverParts.js'

const full = () => ({ generatedAt: 't', trackedTotal: 3700, trackedToday: 10, players: [], activity: [] })

describe('withTrackedCounts', () => {
  it('gives the newest player count and new-today figure without changing the copy it was given', () => {
    const f = full()
    const out = withTrackedCounts(f, { n: 3758, today: 22 })
    expect(out.trackedTotal).toBe(3758)
    expect(out.trackedToday).toBe(22)
    expect(f.trackedTotal).toBe(3700)
    expect(out.generatedAt).toBe('t')
  })

  it('hands back the copy itself when the figures already match', () => {
    const f = full()
    expect(withTrackedCounts(f, { n: 3700, today: 10 })).toBe(f)
  })

  it('returns the same object while nothing changed, so the parts made from it are kept, and a new one when a figure changes', () => {
    const f = full()
    const a = withTrackedCounts(f, { n: 3758, today: 22 })
    expect(withTrackedCounts(f, { n: 3758, today: 22 })).toBe(a)
    expect(partBody(a, 'top', discoverTop)).toBe(partBody(a, 'top', discoverTop))
    const b = withTrackedCounts(f, { n: 3759, today: 23 })
    expect(b).not.toBe(a)
    expect(JSON.parse(partBody(b, 'top', discoverTop).json).trackedTotal).toBe(3759)
  })
})
