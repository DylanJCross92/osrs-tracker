import { describe, expect, it } from 'vitest'
import { questXpPath } from '@/data/questPaths'

describe('questXpPath', () => {
  it('points to the page of the quests that give XP in a skill', () => {
    expect(questXpPath('Agility', 'agility')).toBe('/quests/xp/agility')
    expect(questXpPath('Slayer', 'slayer')).toBe('/quests/xp/slayer')
  })
  it('gives nothing for a skill no quest gives XP in, or without an address', () => {
    expect(questXpPath('Overall', 'overall')).toBeNull()
    expect(questXpPath('Agility', '')).toBeNull()
    expect(questXpPath('Nonsense', 'nonsense')).toBeNull()
  })
})

describe('questXpPath and the real pages', () => {
  it('links to a page for exactly the skills that have one, at the address the page lives at', async () => {
    const { questSkillHubs } = await import('@/data/questPages')
    const { skillSlug } = await import('@/data/methodPages')
    const { SKILL_NAMES } = await import('@/utils/osrsSkills')
    const hubs = new Map(questSkillHubs().map((h) => [h.skill, h.path]))
    expect(hubs.size).toBeGreaterThan(5)
    for (const skill of SKILL_NAMES) expect(questXpPath(skill, skillSlug(skill))).toBe(hubs.get(skill) ?? null)
  })
})
