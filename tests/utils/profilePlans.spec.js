import { describe, expect, it } from 'vitest'
import { profilePlanProgress } from '@/utils/profilePlans'

const goals = [{ skill: 'Agility', currentXp: 0, targetXp: 13_034_431, methodId: 'global', customXpPerHour: 0, quests: [], overrides: [] }]
const plan = {
  updatedAt: '2026-11-30T00:00:00Z', percent: 40, reached: 0, count: 1,
  snapshot: { plan: { hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 2_000_000, statsAt: '2026-11-01T00:00:00Z', goals }, summary: { totalHours: 300, days: 150, netGp: 20_000_000, totalXp: 13_034_431 } },
}

describe('a plan shown on a profile', () => {
  it('falls back to the server progress when the player is not known', () => {
    const r = profilePlanProgress(plan, null)
    expect(r).toMatchObject({ pct: 40, pctText: '40%', done: 0, total: 1, badge: null })
    expect(r.stats).toMatchObject({ hours: 300, days: 150, netGp: 20_000_000, perDay: 2, hoursLeft: null })
  })

  it('measures the whole plan against the player, like the planner does', () => {
    const latest = { skills: { Agility: { xp: 13_100_000, level: 99 } } }
    const r = profilePlanProgress(plan, latest, [])
    expect(r.pct).toBe(100)
    expect(r.pctText).toBe('100%')
    expect(r.done).toBe(1)
    expect(r.stats.hoursLeft).toBe(0)
  })

  it('shows only the simple progress when the plan itself is not shared', () => {
    const hidden = { updatedAt: plan.updatedAt, percent: 55, reached: 2, count: 4, snapshot: null }
    expect(profilePlanProgress(hidden, { skills: {} })).toEqual({ pct: 55, pctText: '55%', done: 2, total: 4, badge: null, stats: null })
  })
})
