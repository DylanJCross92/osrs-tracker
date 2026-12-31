import { describe, expect, it } from 'vitest'
import { parseTypedGoals } from '@/utils/typedGoals'
import { QUEST_LIST } from '@/data/questList'
import { ITEM_GOALS } from '@/data/itemGoals'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const goals = (text) => parseTypedGoals(text)?.goals

describe('parseTypedGoals', () => {
  it('reads a level and a skill in either order, with the usual short names', () => {
    for (const text of ['99 ranged', '99 range', 'ranged 99', 'ranged to 99', 'get level 99 ranged', '99ranged', 'Ranged99', 'lvl 99 range', 'max ranged', '99 rang', '99 ranged.']) expect(goals(text), text).toEqual([{ skill: 'Ranged', level: 99 }])
    expect(goals('70 wc')).toEqual([{ skill: 'Woodcutting', level: 70 }])
    expect(goals('50 rune crafting')).toEqual([{ skill: 'Runecraft', level: 50 }])
    expect(goals('99 rcing')).toEqual([{ skill: 'Runecraft', level: 99 }])
    for (const skill of SKILL_NAMES) expect(goals(`93 ${skill}`), skill).toEqual([{ skill, level: 93 }])
  })

  it('takes several goals, or one level for several skills', () => {
    expect(goals('93 ranged 80 magic')).toEqual([{ skill: 'Ranged', level: 93 }, { skill: 'Magic', level: 80 }])
    expect(goals('ranged 93, magic 80')).toEqual([{ skill: 'Ranged', level: 93 }, { skill: 'Magic', level: 80 }])
    expect(goals('70 att str and def')).toEqual(goals('70 melee'))
    expect(goals('70 melee').map((g) => g.skill)).toEqual(['Attack', 'Strength', 'Defence'])
  })

  it('reads an amount of experience and a base level', () => {
    expect(goals('13m ranged')).toEqual([{ skill: 'Ranged', xp: 13_000_000 }])
    expect(goals('13,034,431 ranged xp')).toEqual([{ skill: 'Ranged', xp: 13_034_431 }])
    expect(goals('1.5m slayer')).toEqual([{ skill: 'Slayer', xp: 1_500_000 }])
    expect(goals('120 ranged')).toEqual([{ skill: 'Ranged', level: 120 }])
    for (const text of ['base 70', 'base 70s', 'all 70', 'all skills to 70', '70 all']) expect(parseTypedGoals(text), text).toEqual({ goals: [], base: 70 })
  })

  it('reads max on its own as every skill at 99', () => {
    expect(parseTypedGoals('max')).toEqual({ goals: [], base: 99 })
    expect(parseTypedGoals('maxed')).toEqual({ goals: [], base: 99 })
  })

  it('leaves everything else to the ordinary search', () => {
    for (const text of ['', 'ranged', '99', 'magic shortbow', 'dragon slayer 2', 'twisted bow', '99 cape', '93 ran', '1 attack', 'base ranged 70', '93 ranged 80']) expect(parseTypedGoals(text), text).toBeNull()
    for (const name of [...QUEST_LIST.map((q) => q.name), ...ITEM_GOALS.map((i) => i.name)]) expect(parseTypedGoals(name), name).toBeNull()
  })
})
