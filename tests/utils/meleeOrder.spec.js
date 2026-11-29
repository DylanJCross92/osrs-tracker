import { describe, it, expect } from 'vitest'
import { meleeOrder } from '@/utils/meleeOrder'
import { xpAtLevel } from '@/utils/xpLevels'

const goal = (skill, from, to) => ({ skill, currentXp: xpAtLevel(from), targetXp: xpAtLevel(to) })
const text = (r) => r.stages.map((s) => `${s.skill} ${s.from}-${s.to}`)

describe('meleeOrder', () => {
  it('trains Attack, Strength and Defence together instead of one after the other', () => {
    const r = meleeOrder([goal('Attack', 1, 60), goal('Strength', 1, 60), goal('Defence', 1, 60)])
    expect(text(r)).toEqual([
      'Strength 1-20', 'Attack 1-20', 'Defence 1-20',
      'Strength 20-40', 'Attack 20-40', 'Defence 20-40',
      'Strength 40-60', 'Attack 40-60', 'Defence 40-60',
    ])
    expect(r.split).toBe(true)
  })

  it('then finishes Strength, then Attack, then Defence past the weapon levels', () => {
    const r = meleeOrder([goal('Attack', 1, 99), goal('Strength', 1, 99), goal('Defence', 1, 99)])
    expect(text(r).slice(-3)).toEqual(['Strength 60-99', 'Attack 60-99', 'Defence 60-99'])
  })

  it('starts each skill where it is', () => {
    const r = meleeOrder([goal('Attack', 10, 60), goal('Strength', 1, 60)])
    expect(text(r).slice(0, 3)).toEqual(['Strength 1-20', 'Attack 10-20', 'Strength 20-40'])
  })

  it('leaves Defence out for a 1 Defence pure and stops a zerker at 45', () => {
    const goals = [goal('Attack', 1, 60), goal('Strength', 1, 60), goal('Defence', 1, 60)]
    expect(text(meleeOrder(goals, { build: 'pure' })).some((s) => s.startsWith('Defence'))).toBe(false)
    const zerker = text(meleeOrder(goals, { build: 'zerker' }))
    expect(zerker.filter((s) => s.startsWith('Defence')).at(-1)).toBe('Defence 40-45')
  })

  it('gives a skiller nothing', () => {
    expect(meleeOrder([goal('Attack', 1, 60), goal('Strength', 1, 60), goal('Defence', 1, 60)], { build: 'skiller' })).toBeNull()
  })

  it('needs at least two of the three, and ignores finished ones', () => {
    expect(meleeOrder([goal('Attack', 1, 60), goal('Mining', 1, 60)])).toBeNull()
    expect(meleeOrder([goal('Attack', 1, 60), goal('Strength', 60, 60)])).toBeNull()
  })

  it('keeps the balance only to 40 when free-to-play, and notes Hitpoints', () => {
    const r = meleeOrder([goal('Attack', 1, 60), goal('Strength', 1, 60), goal('Hitpoints', 10, 60)], { members: false })
    expect(r.balancedTo).toBe(40)
    expect(text(r).slice(-2)).toEqual(['Strength 40-60', 'Attack 40-60'])
    expect(r.hitpoints).toBe(true)
  })
})
