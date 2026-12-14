import { describe, expect, it } from 'vitest'
import { allSkillSummaries, buildSkillSummary } from '@/data/calculatorGoals'
import { SKILL_BY_SLUG, SKILL_INFO } from '@/data/skillInfo'

describe('the answer at the top of a skill calculator', () => {
  it('says how long 99 takes, from the common levels, with every method', () => {
    const attack = buildSkillSummary(SKILL_BY_SLUG.attack)
    expect(attack.heading).toBe('How long does 99 Attack take in OSRS?')
    expect(attack.answer).toContain('Level 1 to 99 Attack is 13,034,431 XP.')
    expect(attack.answer).not.toContain('gp gp')
    expect(attack.times[0]).toMatchObject({ from: 1, xp: 13_034_431, path: '/calculators/attack/1-to-99' })
    expect(attack.times.map((t) => t.from)).toContain(92)
    expect(attack.methods.length).toBeGreaterThan(3)
    expect(attack.methods[0]).toEqual(expect.objectContaining({ name: expect.any(String), levels: expect.any(String), xpText: expect.any(String), gpText: expect.any(String) }))
  })

  it('has one for every calculator that can be planned to 99', () => {
    expect(Object.keys(allSkillSummaries()).length).toBe(SKILL_INFO.length)
  })
})
