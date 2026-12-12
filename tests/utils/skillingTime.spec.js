import { describe, expect, it } from 'vitest'
import { formatSkillHours, skillingFor } from '@/utils/skillingTime'
import { questRequirements } from '@/utils/requirementPlan'
import { QUEST_CAPE } from '@/data/quests'
import { xpAtLevel } from '@/utils/planner'

describe('skilling for a set of levels', () => {
  it('is nothing when every level is already there', () => {
    expect(skillingFor({ Attack: 40 }, { Attack: xpAtLevel(50) })).toEqual({ skills: 0, hours: 0 })
  })
  it('counts the skills still to train and their hours', () => {
    const r = skillingFor({ Attack: 70, Mining: 60 }, { Attack: xpAtLevel(70) })
    expect(r.skills).toBe(1)
    expect(r.hours).toBeGreaterThan(0)
  })
  it('is bigger for the whole quest cape than for one quest, and bigger from level 1 than from a maxed player', () => {
    const cape = skillingFor(questRequirements(QUEST_CAPE, {}).skills, null)
    const one = skillingFor(questRequirements('recipe-for-disaster', {}).skills, null)
    expect(cape.hours).toBeGreaterThan(one.hours)
    expect(cape.skills).toBeGreaterThan(10)
    const maxed = Object.fromEntries(Object.keys(questRequirements(QUEST_CAPE, {}).skills).map((s) => [s, xpAtLevel(99)]))
    expect(skillingFor(questRequirements(QUEST_CAPE, {}).skills, maxed)).toEqual({ skills: 0, hours: 0 })
  })
})

describe('formatting hours', () => {
  it('reads plainly', () => {
    expect(formatSkillHours(0)).toBe('0 h')
    expect(formatSkillHours(0.4)).toBe('under 1 h')
    expect(formatSkillHours(8.46)).toBe('8.5 h')
    expect(formatSkillHours(1234.4)).toBe('1,234 h')
  })
})
