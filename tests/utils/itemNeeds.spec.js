import { describe, expect, it } from 'vitest'
import { ITEM_GOALS, itemGoalById } from '@/data/itemGoals'
import { ITEM_REQUIREMENTS } from '@/data/itemRequirements'
import { getQuest } from '@/data/quests'
import { itemNeeds, needsQuery, needsText } from '@/utils/itemNeeds'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { questsForLevel } from '@/utils/skillQuests'
import { parseTypedGoals } from '@/utils/typedGoals'

describe('item level needs', () => {
  it('lists only real items, skills and levels', () => {
    for (const [id, req] of Object.entries(ITEM_REQUIREMENTS)) {
      expect(itemGoalById(id), id).toBeTruthy()
      for (const [skill, level] of Object.entries(req.levels)) {
        expect(SKILL_NAMES, `${id} ${skill}`).toContain(skill)
        expect(level >= 2 && level <= 99, `${id} ${skill} ${level}`).toBe(true)
      }
    }
  })

  it('says what is needed, in words the search reads back', () => {
    expect(needsText(itemGoalById('twisted-bow'))).toBe('Needs 85 Ranged to use it')
    expect(needsText(itemGoalById('avernic-defender-hilt'))).toBe('Needs 70 Attack and 70 Defence to use the Avernic defender')
    expect(needsText(itemGoalById('fire-cape'))).toBe('')
    for (const item of ITEM_GOALS.filter((i) => itemNeeds(i).length)) {
      expect(parseTypedGoals(needsQuery(itemNeeds(item)))?.goals, item.id).toEqual(itemNeeds(item))
    }
  })
})

describe('quests that help with a level', () => {
  it('offers the biggest XP rewards first, then quests that open a method, without finished ones', () => {
    const list = questsForLevel('Ranged', 93)
    const paying = list.filter((q) => q.xp)
    expect(paying.length).toBeGreaterThan(0)
    expect(paying.map((q) => q.xp)).toEqual([...paying.map((q) => q.xp)].sort((a, b) => b - a))
    for (const q of list) {
      expect(getQuest(q.id), q.id).toBeTruthy()
      expect(q.xp ? getQuest(q.id).rewards.Ranged : q.unlocks).toBeTruthy()
    }
    expect(questsForLevel('Ranged', 93, { done: new Set([paying[0].id]) }).map((q) => q.id)).not.toContain(paying[0].id)
    expect(questsForLevel('Ranged', 93, { rules: { members: false } })).toEqual([])
  })

  it('finds quests that only open a method', () => {
    expect(SKILL_NAMES.some((s) => questsForLevel(s, 99).some((q) => q.unlocks))).toBe(true)
  })
})
