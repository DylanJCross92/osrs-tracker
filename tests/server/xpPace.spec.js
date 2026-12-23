// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { skillPace, gameDay, startOfGameDay, addGameDays } from '../../server/src/utils/xpPace.js'
import { paceRates } from '../../src/utils/weekDays.js'
import { whatsNext } from '../../src/utils/dashboard.js'
import { gameDay as siteGameDay, startOfGameDay as siteStart, addGameDays as siteAdd } from '../../src/utils/gameDay.js'
import { xpAtLevel } from '../../src/utils/xpLevels.js'

const HOUR = 3_600_000
const NOW = Date.UTC(2026, 11, 23, 16, 30) // 11:30 AM Eastern on game day 2026-12-23

// A history of snapshots, one every few hours for `days` days up to NOW, where `gain(skill, hoursBeforeNow)` is the XP that skill gains in each step.
function history({ days = 12, stepHours = 3, mining, smithing = () => 0, start = { Mining: 8_000_000, Smithing: 50_000 } }) {
  const out = []
  let m = start.Mining
  let s = start.Smithing
  for (let h = days * 24; h >= 0; h -= stepHours) {
    m += mining(h)
    s += smithing(h)
    out.push({ capturedAt: new Date(NOW - h * HOUR).toISOString(), overallXp: m + s, overallLevel: 500, skills: { Mining: { xp: m, level: 90 }, Smithing: { xp: s, level: 40 } } })
  }
  return out
}

// What the dashboard says for Mining to 99, from its own code.
function dashboard(snaps) {
  const latest = snaps[snaps.length - 1]
  const items = whatsNext({ latest, achievements: [], days: [], pace: paceRates(snaps, NOW), now: NOW, limit: 20 })
  return items.find((i) => i.key === 'Mining:99') || null
}
function bot(snaps) {
  const latest = snaps[snaps.length - 1]
  return skillPace(snaps, 'Mining', xpAtLevel(99) - latest.skills.Mining.xp, NOW)
}

const scenarios = {
  'trained steadily all week and today': history({ mining: (h) => (h % 24 < 12 ? 40_000 : 5_000) }),
  'a big day today after a quiet week': history({ mining: (h) => (h < 12 ? 120_000 : h % 48 < 6 ? 10_000 : 0) }),
  'trained all week, nothing yet today': history({ mining: (h) => (h > 12 && h % 24 < 10 ? 60_000 : 0) }),
  'a break from everything for the last days': history({ mining: (h) => (h > 72 ? 50_000 : 0), smithing: (h) => (h > 72 ? 1_000 : 0) }),
  'a little Mining, and mostly Smithing lately': history({ mining: (h) => (h > 96 ? 30_000 : 0), smithing: (h) => (h < 72 ? 8_000 : 0) }),
}

describe('the bot projects a skill the way the dashboard does', () => {
  for (const [name, snaps] of Object.entries(scenarios)) {
    it(name, () => {
      const d = dashboard(snaps)
      const b = bot(snaps)
      if (!d) {
        // The dashboard shows nothing: no pace, or the skill is set aside.
        expect(b === null || b.notTrained === true || b.perDay === 0).toBe(true)
        return
      }
      expect(b.perDay).toBeGreaterThan(0)
      expect(b.offset).toBe(d.dueOffset)
      if (d.etaDays != null) expect(b.days).toBeCloseTo(d.etaDays, 6)
    })
  }
})

describe('game days', () => {
  it('match the site: a day runs 6 AM to 6 AM Eastern', () => {
    for (const t of [NOW, Date.UTC(2026, 11, 23, 10, 59), Date.UTC(2026, 11, 23, 11, 0), Date.UTC(2026, 6, 4, 9, 30), Date.UTC(2026, 10, 1, 9, 59)]) {
      expect(gameDay(t)).toBe(siteGameDay(t))
      expect(startOfGameDay(t)).toBe(siteStart(t))
    }
    expect(addGameDays('2026-12-30', 3)).toBe(siteAdd('2026-12-30', 3))
  })
})

describe('with too little to go on', () => {
  it('says so', () => {
    expect(skillPace([], 'Mining', 1000, NOW)).toBe(null)
    expect(skillPace([scenarios['trained steadily all week and today'][0]], 'Mining', 1000, NOW)).toBe(null)
  })
})
