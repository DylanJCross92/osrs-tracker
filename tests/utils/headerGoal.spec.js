import { describe, it, expect } from 'vitest'
import { headerGoalView } from '@/utils/headerGoal'
import { xpAtLevel } from '@/utils/xpLevels'

const now = new Date('2026-12-12T12:00:00Z').getTime()
const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString()
const snap = (d, level, skill = 'Fishing') => ({ capturedAt: daysAgo(d), skills: { [skill]: { xp: xpAtLevel(level), level } } })
const tracked = (extra = {}) => ({ id: 1, skill: 'Fishing', title: '90 Fishing', fromPlan: false, pinned: true, reached: false, startXp: xpAtLevel(76), currentXp: xpAtLevel(84), targetXp: xpAtLevel(90), ...extra })

describe('the goal in the profile header', () => {
  it('is nothing without a plan or a pinned goal', () => {
    expect(headerGoalView({ goals: [tracked({ pinned: false })] }, now)).toBeNull()
  })

  it('says the target, where they are and, from the recent pace, the date to reach it', () => {
    const history = [snap(10, 80), snap(0, 84)]
    const g = headerGoalView({ goals: [tracked()], history }, now)
    expect(g).toMatchObject({ title: 'Fishing 90', start: '76', current: 'Level 84', target: '90' })
    const perDay = (xpAtLevel(84) - xpAtLevel(80)) / 10
    const days = Math.ceil((xpAtLevel(90) - xpAtLevel(84)) / perDay)
    const date = new Date(now + days * 86_400_000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(days > 19 ? { year: 'numeric' } : {}) })
    expect(g.date).toBe(date)
  })

  it('gives no date when there is no pace to read', () => {
    expect(headerGoalView({ goals: [tracked()] }, now).date).toBe('')
  })

  it('tells a target that is not a level in XP', () => {
    const g = headerGoalView({ goals: [tracked({ targetXp: 13_000_000 })] }, now)
    expect(g).toMatchObject({ title: '13M Fishing XP', target: '13M' })
  })

  it('follows the skill being worked on in a shared plan, with a finish date from the hours left', () => {
    const goals = [
      { skill: 'Mining', currentXp: xpAtLevel(60), targetXp: xpAtLevel(70), methodId: 'global', customXpPerHour: 0, quests: [] },
      { skill: 'Fishing', currentXp: xpAtLevel(76), targetXp: xpAtLevel(90), methodId: 'global', customXpPerHour: 0, quests: [] },
    ]
    const shown = [{ planId: 'a', isGoal: true, updatedAt: daysAgo(20), snapshot: { plan: { hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 2_000_000, statsAt: daysAgo(20), goals } } }]
    const latest = { skills: { Mining: { xp: xpAtLevel(70), level: 70 }, Fishing: { xp: xpAtLevel(84), level: 84 } } }
    const g = headerGoalView({ plan: { planId: 'a', name: 'My plan', percent: 60 }, shown, latest, history: [] }, now)
    expect(g).toMatchObject({ title: 'Fishing 90', done: 1, count: 2, start: '76', current: 'Level 84', target: '90' })
    expect(g.date).toMatch(/^[A-Z][a-z]{2} \d/)
  })

  it('still names the next skill when the whole plan is not shared', () => {
    const plan = { planId: 'a', name: 'My plan', percent: 60, count: 2, reached: 1 }
    const goals = [tracked({ id: 1, skill: 'Mining', fromPlan: true, pinned: false, reached: true }), tracked({ id: 2, fromPlan: true, pinned: false })]
    expect(headerGoalView({ plan, shown: [{ planId: 'a', isGoal: true, snapshot: null }], goals }, now)).toMatchObject({ title: 'Fishing 90', done: 1, count: 2 })
    // Another plan in the header, not shared: only its name and how far along it is.
    expect(headerGoalView({ plan, shown: [{ planId: 'a', isGoal: false, snapshot: null }], goals }, now)).toMatchObject({ title: 'My plan', start: '', current: '60% there', target: '', date: '' })
  })

  it('says a finished plan is done', () => {
    const plan = { planId: 'a', name: 'My plan', percent: 100 }
    const g = headerGoalView({ plan, goals: [tracked({ fromPlan: true, pinned: false, reached: true })] }, now)
    expect(g).toMatchObject({ title: 'My plan', pct: 100, current: 'Every goal reached', date: '' })
  })
})
