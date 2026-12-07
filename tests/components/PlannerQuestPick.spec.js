// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import PlannerQuestPick from '@/components/planner/PlannerQuestPick.vue'

describe('PlannerQuestPick', () => {
  beforeEach(() => localStorage.clear())

  it('finds a quest by part of its name and lists the levels it needs from level 1', async () => {
    const w = mount(PlannerQuestPick, { props: { skills: null, members: true } })
    await w.find('input').trigger('focusin')
    await w.find('input').setValue('dragon slayer ii')
    const first = w.find('.pqp-list button')
    expect(first.text()).toContain('Dragon Slayer II')
    await first.trigger('click')
    expect(w.find('.pqp-need h3').text()).toContain('Dragon Slayer II')
    expect(w.findAll('.pqp-rows li').length).toBeGreaterThan(2)
    expect(w.text()).toContain('counted from level 1')
  })

  it('leaves out members quests on a free-to-play account', async () => {
    const w = mount(PlannerQuestPick, { props: { skills: null, members: false } })
    await w.find('input').trigger('focusin')
    await w.find('input').setValue('dragon slayer ii')
    expect(w.find('.pqp-list').exists()).toBe(false)
    expect(w.find('.pqp-none').exists()).toBe(true)
  })

  it('hands the quest on and counts levels the player already has as done', async () => {
    const skills = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Hitpoints', 'Magic', 'Ranged', 'Prayer', 'Crafting', 'Mining', 'Smithing', 'Fishing', 'Cooking', 'Firemaking', 'Woodcutting', 'Agility', 'Herblore', 'Thieving', 'Fletching', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'].map((s) => [s, { xp: 13_034_431, level: 99 }]))
    const w = mount(PlannerQuestPick, { props: { skills, members: true } })
    await w.find('input').trigger('focusin')
    await w.find('input').setValue('dragon slayer ii')
    await w.find('.pqp-list button').trigger('click')
    expect(w.find('.pqp-clear').exists()).toBe(true)
    expect(w.find('.pqp-actions .btn-primary').attributes('disabled')).toBeDefined()
  })

  it('shows the results as a dropdown only while the search has the focus', async () => {
    const w = mount(PlannerQuestPick, { props: { skills: null, members: true } })
    await w.find('input').trigger('focusin')
    await w.find('input').setValue('dragon')
    expect(w.find('.pqp-find .pqp-list').exists()).toBe(true)
    await w.find('.pqp-find').trigger('focusout')
    expect(w.find('.pqp-list').exists()).toBe(false)
  })
})
