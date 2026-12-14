import { describe, expect, it } from 'vitest'
import { AUTO_FAST, planGoal, xpAtLevel } from '@/utils/planner'

// What the Fastest route has to get right, checked against the wiki's training guides.
const route = (skill, from = 1, to = 99) => planGoal({ skill, currentXp: xpAtLevel(from), targetXp: xpAtLevel(to), methodId: AUTO_FAST, boosts: [] }).segments
const ids = (skill, from, to) => route(skill, from, to).map((s) => s.method.id)

describe('the Fastest route', () => {
  it('uses dragon bones on a gilded altar until superior dragon bones at 70', () => {
    expect(route('Prayer').map((s) => [s.method.id, s.startLevel])).toEqual([['prayer-dragon', 1], ['prayer-superior', 70]])
  })

  it('chins on long fuse for Defence once the level allows, and only for Defence', () => {
    expect(ids('Defence').at(-1)).toBe('defence-black-chins')
    expect(ids('Attack').at(-1)).toBe('attack-maniacal-monkeys')
  })

  it('farms by runs rather than Tithe Farm', () => {
    expect(ids('Farming')).not.toContain('farming-tithe')
  })

  it('does not train on drift nets, which split the xp between two skills', () => {
    expect(ids('Fishing')).not.toContain('fishing-drift-net')
    expect(ids('Hunter')).not.toContain('hunter-drift-nets')
  })

  it('takes the fast Prison of Raeun from 65 and the Sepulchre floors from 77', () => {
    expect(ids('Agility', 65, 99)).toEqual(['agility-prison-of-raun-fast', 'agility-sepulchre-4', 'agility-sepulchre-5'])
  })

  it('speeds lava runes up as the level climbs', () => {
    const lava = route('Runecraft', 25, 90)
    expect(lava.map((s) => s.method.id)).toEqual(['runecraft-lava'])
    expect(lava[0].xpPerHour).toBeGreaterThan(75000)
  })
})
