import { describe, it, expect } from 'vitest'
import { paceRates, paceSpanDays, weekDaysFrom } from '@/utils/weekDays'
import { skillRates, timelineModel, whatsNext } from '@/utils/dashboard'
import { projectFinish } from '@/utils/plannerTools'
import { xpAtLevel } from '@/utils/planner'

const HOUR = 3_600_000
const DAY = 24 * HOUR
// 6 AM Eastern is 11:00 UTC in November (EST).
const sixAm = Date.UTC(2026, 10, 17, 11, 0, 0)

// A player who gains 100k Slayer XP a day, with a snapshot at 6 AM (the start of each game day) and one at the evening.
const steadyHistory = (upTo) => {
  const snaps = []
  let xp = 1_000_000
  for (let t = sixAm - 9 * DAY; t <= upTo; t += DAY / 2) {
    snaps.push({ capturedAt: new Date(t).toISOString(), overallXp: xp, skills: { Slayer: { xp, level: 90 } } })
    xp += 50_000
  }
  return snaps
}

describe('paceRates after a gap in tracking', () => {
  it('leaves what was gained while the player could not be tracked out of the pace', () => {
    const snaps = steadyHistory(sixAm + 5 * 60_000)
    // Seen 4 days before the end, back with a million more than the pace explains.
    const i = snaps.length - 9
    const jumped = snaps.map((s, k) => (k < i ? s : { ...s, overallXp: s.overallXp + 1_000_000, skills: { Slayer: { ...s.skills.Slayer, xp: s.skills.Slayer.xp + 1_000_000 } } }))
    jumped[i] = { ...jumped[i], gapFrom: snaps[i - 1].capturedAt }
    const normal = paceRates(snaps, sixAm + 5 * 60_000).rates.get('Slayer')
    const withGap = paceRates(jumped, sixAm + 5 * 60_000).rates.get('Slayer')
    expect(withGap).toBeGreaterThan(0)
    expect(withGap).toBeLessThan(normal * 1.2)
  })
})

describe('paceSpanDays', () => {
  it('is the real time between the starting snapshot and the newest one, not a count of days', () => {
    const snaps = steadyHistory(sixAm + 5 * 60_000)
    const span = paceSpanDays(snaps, sixAm + 5 * 60_000)
    expect(span).toBeGreaterThan(6)
    expect(span).toBeLessThan(7.6)
  })

  it('is at least a day and null when there is nothing to measure', () => {
    const now = sixAm + 12 * HOUR
    const snaps = [
      { capturedAt: new Date(now - 2 * HOUR).toISOString(), overallXp: 1, skills: {} },
      { capturedAt: new Date(now).toISOString(), overallXp: 2, skills: {} },
    ]
    expect(paceSpanDays(snaps, now)).toBe(1)
    expect(paceSpanDays([], now)).toBeNull()
  })
})

describe('skillRates over real time', () => {
  const days = [{ skills: [{ skill: 'Slayer', xp: 700_000 }] }, { skills: [] }]
  it('divides by the span when one is given, and by the number of days when not', () => {
    expect(skillRates(days, 7).get('Slayer')).toBeCloseTo(100_000)
    expect(skillRates(days).get('Slayer')).toBeCloseTo(350_000)
  })
})

describe('projected dates do not swing with the time of day', () => {
  const etaAt = (now) => {
    const snaps = steadyHistory(now)
    const days = weekDaysFrom(snaps, now)
    const items = whatsNext({ latest: { skills: { Slayer: { xp: xpAtLevel(96) } } }, days, spanDays: paceSpanDays(snaps, now), limit: 10 })
    return items.find((i) => i.key === 'Slayer:99').etaDays
  }

  it('gives about the same finish just after the 6 AM reset as in the evening', () => {
    const morning = etaAt(sixAm + 5 * 60_000)
    const evening = etaAt(sixAm + 15 * HOUR)
    expect(Number.isFinite(morning)).toBe(true)
    // Counting today as a full day made the morning ETA roughly a seventh longer (and the evening one shorter).
    expect(Math.abs(morning - evening) / evening).toBeLessThan(0.05)
  })

  it('beats the old whole-day divisor in the morning', () => {
    const now = sixAm + 5 * 60_000
    const snaps = steadyHistory(now)
    const days = weekDaysFrom(snaps, now)
    const oldRate = skillRates(days).get('Slayer')
    const newRate = skillRates(days, paceSpanDays(snaps, now)).get('Slayer')
    expect(newRate).toBeGreaterThan(oldRate)
    expect(newRate).toBeGreaterThan(80_000)
  })
})

describe('projectFinish measures up to the newest snapshot', () => {
  const now = new Date('2026-11-21T12:00:00Z')
  const goals = [{ skill: 'Mining', currentXp: 1_000_000, targetXp: 2_000_000 }]
  const snap = (hoursAgo, xp) => ({ capturedAt: new Date(now.getTime() - hoursAgo * HOUR).toISOString(), skills: { Mining: { xp } } })
  it('does not count the hours since the last refresh as time with no gains', () => {
    // 100k gained over the 10 days up to the last snapshot, which was taken 18 hours ago.
    const r = projectFinish({
      snapshots: [snap(10 * 24 + 18, 1_000_000), snap(18, 1_100_000)],
      goals, remainingXp: 900_000, plannedDays: 200, baselineAt: new Date(now.getTime() - (10 * 24 + 18) * HOUR).toISOString(), now,
    })
    expect(Math.round(r.xpPerDay)).toBe(10_000)
  })
})

describe('pace from the last seven full game days', () => {
  // 6 AM Eastern (11:00 UTC) on Monday 23 Nov 2026 starts the current game day; the player gains 300k Agility XP in each of the seven days before it.
  const todayStart = Date.UTC(2026, 10, 23, 11, 0, 0)
  const BASE = 5_000_000
  const snapsAt = (extra = []) => {
    const out = []
    for (let d = 7; d >= 0; d--) {
      const xp = BASE + (7 - d) * 300_000
      out.push({ capturedAt: new Date(todayStart - d * DAY).toISOString(), overallXp: xp, skills: { Agility: { xp, level: 90 } } })
    }
    return [...out, ...extra]
  }
  const AT_EDGE = BASE + 7 * 300_000
  const snap = (t, xp) => ({ capturedAt: new Date(t).toISOString(), overallXp: xp, skills: { Agility: { xp, level: 90 } } })
  it('averages the seven complete days and ignores a morning with nothing played yet', () => {
    const morning = Date.UTC(2026, 10, 23, 13, 54)
    const a = paceRates(snapsAt(), morning)
    const b = paceRates(snapsAt([snap(morning, AT_EDGE)]), morning)
    expect(a.rates.get('Agility')).toBeCloseTo(300_000, 0)
    // The extra snapshot with no gain does not dilute the pace.
    expect(b.rates.get('Agility')).toBeCloseTo(300_000, 0)
    expect(b.today.get('Agility')).toBeUndefined()
  })
  it('counts what was gained so far today separately', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    const p = paceRates(snapsAt([snap(now, AT_EDGE + 120_000)]), now)
    expect(p.today.get('Agility')).toBe(120_000)
    expect(p.rates.get('Agility')).toBeCloseTo(300_000, 0)
  })
  it('dates a goal by game day: the whole of today is still ahead in the morning, so 500K at 300K a day lands tomorrow', () => {
    const now = Date.UTC(2026, 10, 23, 13, 54)
    const pace = paceRates(snapsAt([snap(now, AT_EDGE)]), now)
    const items = whatsNext({ latest: { skills: { Agility: { xp: xpAtLevel(91) - 500_000, level: 90 } } }, days: [], pace, now, limit: 5 })
    const lvl = items.find((i) => i.key === 'Agility:91')
    // Today's average day (300k), then 200k of the next one.
    expect(lvl.dueOffset).toBe(1)
    const g = timelineModel(items, now).groups.find((x) => x.items.some((i) => i.key === 'Agility:91'))
    expect(g.whenText).toBe('tomorrow')
    expect(g.day).toBe(24)
  })
  it('counts XP already gained today against today, and finishes today when the average day covers it', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    const cur = AT_EDGE + 200_000
    const pace = paceRates(snapsAt([snap(now, cur)]), now)
    const near = whatsNext({ latest: { skills: { Agility: { xp: xpAtLevel(91) - 90_000, level: 90 } } }, days: [], pace, now, limit: 5 }).find((i) => i.key === 'Agility:91')
    // 100k are left in today's average day and 90k are needed: still today.
    expect(near.dueOffset).toBe(0)
    const far = whatsNext({ latest: { skills: { Agility: { xp: xpAtLevel(91) - 250_000, level: 90 } } }, days: [], pace, now, limit: 5 }).find((i) => i.key === 'Agility:91')
    // 100k today, then 150k on the next day.
    expect(far.dueOffset).toBe(1)
  })
  it('projects at today\'s pace when a big day beats the weekly average', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    // The average is 300k a day, but 600k has already been gained today: 500k to go is no more than tomorrow, not a day on the average.
    const pace = paceRates(snapsAt([snap(now, AT_EDGE + 600_000)]), now)
    const item = whatsNext({ latest: { skills: { Agility: { xp: xpAtLevel(91) - 500_000, level: 90 } } }, days: [], pace, now, limit: 5 }).find((i) => i.key === 'Agility:91')
    expect(item.dueOffset).toBe(1)
    expect(item.etaDays).toBeCloseTo(500_000 / 600_000, 2)
  })
  // Four quiet days, then three of 300k, 340k and 380k, and 30k so far today: a week like Mining's on 3 December.
  const burst = (now, soFar = 30_000) => {
    const gains = [0, 0, 0, 0, 300_000, 340_000, 380_000]
    let xp = 900_000
    const mine = (t, v) => ({ capturedAt: new Date(t).toISOString(), overallXp: v, skills: { Mining: { xp: v } } })
    const out = [mine(todayStart - 7 * DAY, xp)]
    gains.forEach((g, i) => out.push(mine(todayStart - (6 - i) * DAY, (xp += g))))
    if (soFar) out.push(mine(now, (xp += soFar)))
    return { snaps: out, xp }
  }
  it('knows what a day of training a skill brings, apart from the average over every day', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    const p = paceRates(burst(now).snaps, now)
    expect(p.rates.get('Mining')).toBeCloseTo(1_020_000 / 7, 0)
    expect(p.typical.get('Mining')).toBeCloseTo(340_000, 0)
    expect(p.yesterday.get('Mining')).toBe(380_000)
  })
  it('names the highest level today should reach in the skill being trained', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    // 60k short of 73, with 310k of a usual mining day still to come: that covers 75 (277k) but not 76 (403k).
    const cur = xpAtLevel(73) - 60_000
    const pace = paceRates(burst(now).snaps, now)
    const mining = whatsNext({ latest: { skills: { Mining: { xp: cur } } }, days: [], pace, now }).find((i) => i.kind === 'level')
    expect(mining.title).toBe('Reach level 75 Mining')
    expect(mining.detail).toContain('3 levels')
    expect(mining.dueOffset).toBe(0)
  })
  it('keeps that through the morning, before today has any XP, on the strength of yesterday', () => {
    const now = Date.UTC(2026, 10, 23, 13, 54)
    const pace = paceRates(burst(now, 0).snaps, now)
    const mining = whatsNext({ latest: { skills: { Mining: { xp: xpAtLevel(73) - 60_000 } } }, days: [], pace, now }).find((i) => i.kind === 'level')
    expect(mining.title).toBe('Reach level 75 Mining')
  })
  it('goes by the seven day average for a skill that is not the one being trained', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    const { snaps } = burst(now)
    // Today's XP is in another skill, so Mining is back to its 146k a day: 73 (60k) today, not 74.
    const last = snaps[snaps.length - 1]
    last.skills = { Mining: { xp: snaps[snaps.length - 2].skills.Mining.xp }, Attack: { xp: 5_000 } }
    const pace = paceRates(snaps, now)
    const mining = whatsNext({ latest: { skills: { Mining: { xp: xpAtLevel(73) - 60_000 } } }, days: [], pace, now }).find((i) => i.skill === 'Mining')
    expect(mining.title).toBe('Reach level 73 Mining')
  })
  // Attack was trained until `idleDays` complete game days ago, Mining in the days since (and a little so far today).
  const movedOn = (now, idleDays) => {
    let attack = 200_000
    let mining = 900_000
    const at = (t) => ({ capturedAt: new Date(t).toISOString(), overallXp: attack + mining, skills: { Attack: { xp: attack }, Mining: { xp: mining } } })
    const out = [at(todayStart - 7 * DAY)]
    for (let back = 7; back >= 1; back--) {
      if (back > idleDays) attack += 100_000
      else mining += 300_000
      out.push(at(todayStart - (back - 1) * DAY))
    }
    mining += 30_000
    out.push(at(now))
    return { pace: paceRates(out, now), latest: { skills: { Attack: { xp: xpAtLevel(90) - 20_000 }, Mining: { xp: xpAtLevel(90) - 20_000 } } } }
  }
  const nextFor = (now, idleDays) => {
    const { pace, latest } = movedOn(now, idleDays)
    const achievements = [{ key: 'a', type: 'skill_xp', skill: 'Attack', value: 6_000_000, current: 5_000_000, progress: 0.83 }]
    return whatsNext({ latest, achievements, days: [], pace, now, limit: 10 })
  }
  it('leaves out a skill with nothing in it for two days while another was trained', () => {
    const items = nextFor(Date.UTC(2026, 10, 23, 20, 0), 2)
    expect(items.some((i) => i.skill === 'Attack')).toBe(false)
    expect(items.some((i) => i.skill === 'Mining')).toBe(true)
  })
  it('keeps a skill that has only had one day off', () => {
    const items = nextFor(Date.UTC(2026, 10, 23, 20, 0), 1)
    expect(items.some((i) => i.skill === 'Attack' && i.kind === 'level')).toBe(true)
    expect(items.some((i) => i.key === 'a')).toBe(true)
  })
  it('keeps the whole week after a break from everything', () => {
    const now = Date.UTC(2026, 10, 23, 20, 0)
    // Nothing at all gained in the last three days.
    const snaps = [
      { capturedAt: new Date(todayStart - 7 * DAY).toISOString(), overallXp: 1, skills: { Attack: { xp: 100_000 } } },
      { capturedAt: new Date(todayStart - 4 * DAY).toISOString(), overallXp: 2, skills: { Attack: { xp: 200_000 } } },
    ]
    const rested = paceRates(snaps, now)
    expect(rested.recent.size).toBe(0)
    const latest = { skills: { Attack: { xp: xpAtLevel(90) - 20_000 } } }
    expect(whatsNext({ latest, days: [], pace: rested, now }).some((i) => i.skill === 'Attack')).toBe(true)
  })
  it('uses the days it has with a short history, and nothing without any', () => {
    const now = Date.UTC(2026, 10, 23, 13, 54)
    expect(paceRates([], now)).toBeNull()
    const three = [snap(todayStart - 3 * DAY, BASE), snap(todayStart - 2 * DAY, BASE + 300_000), snap(todayStart - DAY, BASE + 600_000), snap(todayStart, BASE + 900_000)]
    expect(paceRates(three, now).rates.get('Agility')).toBeCloseTo(300_000, 0)
  })
})
