import { describe, it, expect } from 'vitest'
import { planPurpose, methodNames } from '@/utils/planPurpose'

const entry = (skill, hours, netGp, startLevel = 1, targetLevel = 50) => ({ skill, hours, netGp, startLevel, targetLevel, done: false })
const plan = (...names) => ({ segments: names.map((name) => ({ method: { name } })) })

describe('planPurpose', () => {
  it('says nothing for a plan that was not made by the Smart Planner or has nothing left to train', () => {
    expect(planPurpose({ profile: null, plans: [], timeline: { entries: [entry('Mining', 5, 1000)] } })).toBeNull()
    expect(planPurpose({ profile: { goal: 'money' }, plans: [], timeline: { entries: [{ ...entry('Mining', 0, 0), done: true }] } })).toBeNull()
  })

  it('explains how a money plan earns: the total, the rate, and each skill with what it earns an hour', () => {
    const timeline = { entries: [entry('Slayer', 10, 3_000_000, 1, 70), entry('Crafting', 4, 400_000, 1, 60)] }
    const p = planPurpose({ profile: { goal: 'money' }, plans: [plan('Slayer tasks'), plan('Opal jewellery', 'Jade jewellery')], timeline })
    expect(p.money).toBe(true)
    expect(p.kicker).toBe('How this makes money')
    expect(p.headline).toBe('About 3.4M gp earned while you train')
    expect(p.sub).toMatch(/pays best at your level/)
    expect(p.sub).toMatch(/243K gp an hour/)
    expect(p.rows[0]).toMatchObject({ skill: 'Slayer', levels: '1 → 70', method: 'Slayer tasks', gpText: '+3.0M gp', rateText: '300K gp an hour', cost: false })
    expect(p.rows[1].method).toBe('Opal jewellery and Jade jewellery')
  })

  it('does not promise earnings when the plan costs gp: the levels are what open the money', () => {
    const p = planPurpose({ profile: { goal: 'money' }, plans: [plan('Method')], timeline: { entries: [entry('Smithing', 10, -500_000)] } })
    expect(p.headline).toBe('Trained for the money it opens up')
    expect(p.rows[0]).toMatchObject({ gpText: '-500K gp', cost: true })
  })

  it('gives other goals a sentence and the time each skill takes', () => {
    const p = planPurpose({ profile: { goal: 'afk' }, plans: [plan('A')], timeline: { entries: [entry('Fishing', 12, 0, 1, 60)] } })
    expect(p.money).toBe(false)
    expect(p.kicker).toBe('What this plan does')
    expect(p.sub).toMatch(/little attention/)
    expect(p.rows[0].gpText).toBe('')
    expect(p.rows[0].timeText).toMatch(/12/)
  })
})

describe('methodNames', () => {
  it('lists the methods of a route in order, a few in full', () => {
    expect(methodNames(plan('A'))).toBe('A')
    expect(methodNames(plan('A', 'B', 'A'))).toBe('A and B')
    expect(methodNames(plan('A', 'B', 'C', 'D'))).toBe('A, B and 2 more')
    expect(methodNames(null)).toBe('')
  })
})

describe('planPurpose with an aim', () => {
  const timeline = { entries: [entry('Slayer', 10, 3_000_000, 1, 70), entry('Crafting', 4, 400_000, 1, 60)] }
  const plans = [plan('Slayer tasks'), plan('Opal jewellery')]

  it('says the aim is reached when the plan earns it', () => {
    const p = planPurpose({ profile: { goal: 'money', moneyGoal: 3_000_000 }, plans, timeline })
    expect(p.kicker).toBe('Your aim: 3M gp')
    expect(p.headline).toBe('Earns about 3.4M gp: your 3M gp aim is reached')
    expect(p.reaches).toBe(1)
  })

  it('says how far it gets when it falls short, and why', () => {
    const p = planPurpose({ profile: { goal: 'money', moneyGoal: 10_000_000 }, plans, timeline })
    expect(p.headline).toBe('Earns about 3.4M gp, 34% of your 10M gp aim')
    expect(p.sub).toMatch(/as far as the plan goes/)
    expect(p.reaches).toBeCloseTo(0.34)
  })
})
