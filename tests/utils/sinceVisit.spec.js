import { beforeEach, describe, it, expect } from 'vitest'
import { noteVisit, sinceLastVisit, NEW_VISIT_AFTER_MS } from '@/utils/sinceVisit'

const now = new Date('2026-11-14T15:00:00Z').getTime()
const H = 3_600_000
const snap = (hoursAgo, overallXp, mining, attack = 50) => ({
  capturedAt: new Date(now - hoursAgo * H).toISOString(),
  overallXp,
  skills: { Mining: { xp: 0, level: mining }, Attack: { xp: 0, level: attack } },
})

beforeEach(() => localStorage.clear())

describe('noteVisit', () => {
  it('has no earlier visit the first time, then compares with it', () => {
    expect(noteVisit('Zezima', now - 3 * 24 * H)).toBeNull()
    expect(noteVisit('Zezima', now)).toBe(now - 3 * 24 * H)
  })

  it('treats a quick refresh as the same visit', () => {
    noteVisit('Zezima', now - 3 * 24 * H)
    const first = noteVisit('Zezima', now) // the new visit, compared with 3 days ago
    expect(noteVisit('Zezima', now + 30 * 60_000)).toBe(first)
    expect(noteVisit('Zezima', now + 60 * 60_000)).toBe(first)
  })

  it('moves the baseline on after a long time away', () => {
    noteVisit('Zezima', now - 10 * 24 * H)
    noteVisit('Zezima', now - 3 * 24 * H)
    expect(noteVisit('Zezima', now - 3 * 24 * H + NEW_VISIT_AFTER_MS + 1000)).toBe(now - 3 * 24 * H)
  })

  it('keeps each player apart, ignoring capital letters', () => {
    noteVisit('Zezima', now - 48 * H)
    expect(noteVisit('someone else', now)).toBeNull()
    expect(noteVisit('ZEZIMA', now)).toBe(now - 48 * H)
  })
})

describe('sinceLastVisit', () => {
  const tracked = [snap(100, 1_000_000, 70), snap(48, 1_200_000, 70), snap(1, 1_900_000, 73, 51)]
  const latest = tracked[2]

  it('lists the XP, levels, records and achievements since the visit', () => {
    const r = sinceLastVisit({
      since: now - 48 * H,
      tracked,
      latest,
      records: [{ end: new Date(now - 5 * H).toISOString() }, { end: new Date(now - 90 * H).toISOString() }, { locked: true, end: new Date(now - 1 * H).toISOString() }],
      timeline: [{ occurredAt: new Date(now - 10 * H).toISOString() }, { occurredAt: new Date(now - 200 * H).toISOString() }],
      now,
    })
    expect(r.xp).toBe(700_000)
    expect(r.levels).toEqual([{ skill: 'Mining', level: 73, gained: 3 }, { skill: 'Attack', level: 51, gained: 1 }])
    expect(r.records).toBe(1)
    expect(r.achievements).toBe(1)
  })

  it('stays quiet on a first visit, a short break, or when nothing changed', () => {
    expect(sinceLastVisit({ since: null, tracked, latest, now })).toBeNull()
    expect(sinceLastVisit({ since: now - 2 * H, tracked, latest, now })).toBeNull()
    const same = [snap(100, 1_000_000, 70), snap(1, 1_000_000, 70)]
    expect(sinceLastVisit({ since: now - 48 * H, tracked: same, latest: same[1], now })).toBeNull()
  })
})
