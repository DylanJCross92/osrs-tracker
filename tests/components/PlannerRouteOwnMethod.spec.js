import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import PlannerRoute from '@/components/planner/PlannerRoute.vue'
import { AUTO_FAST, planGoal, setOverrideRange, xpAtLevel } from '@/utils/planner'

// The method sheet of a route step has a way to enter a method of the player's own, for any set of levels.
const goal = { skill: 'Mining', currentXp: xpAtLevel(1), targetXp: xpAtLevel(60), methodId: AUTO_FAST, customXpPerHour: 0, quests: [] }
Element.prototype.scrollIntoView = () => {} // jsdom has none
let wrapper
const open = (segments) => {
  wrapper = mount(PlannerRoute, { props: { segments, skill: 'Mining' }, attachTo: document.body })
  return wrapper
}
const sheet = () => document.querySelector('.msheet')
const type = async (el, value) => {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('blur', { bubbles: true }))
  await nextTick()
}
afterEach(() => {
  wrapper?.unmount()
  document.body.innerHTML = ''
})

describe('the method sheet of a route step', () => {
  it('offers a way to enter your own method, and sets it for the levels with its figures', async () => {
    const plan = planGoal(goal)
    const w = open(plan.segments)
    await w.find('.rtl-card.is-pick').trigger('click')
    expect(sheet()).toBeTruthy()
    // The step opens on its own method; entering your own takes its place until there is xp an hour to use
    expect(document.querySelector('.msheet-apply').textContent).toContain('Copper & tin')

    document.querySelector('.msheet-tabs button:nth-child(3)').click()
    await nextTick()
    expect(document.querySelector('.msheet-apply')).toBeNull()
    const [name, xp, gp] = document.querySelectorAll('.msheet .cmf input')
    // Nothing to apply until there is xp an hour
    await type(name, 'My iron spot')
    expect(document.querySelector('.msheet-apply')).toBeNull()
    await type(xp, '45,000')
    await type(gp, '-20000')
    const bar = document.querySelector('.msheet-apply')
    expect(bar.textContent).toContain('My iron spot')

    bar.querySelector('.btn-primary').click()
    await nextTick()
    const [set] = w.emitted('set').at(-1)
    expect(set).toMatchObject({ methodId: 'custom', custom: { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000 } })
    expect(set.toLevel).toBeGreaterThan(set.fromLevel)
    expect(sheet()).toBeNull()
  })

  it('opens an own-method step with its figures filled in, ready to change', async () => {
    const overrides = setOverrideRange([], 20, 40, 'custom', { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: null })
    const plan = planGoal({ ...goal, overrides })
    const w = open(plan.segments)
    const mine = plan.segments.findIndex((s) => s.method?.custom)
    await w.findAll('.rtl-card.is-pick')[mine].trigger('click')
    const [name, xp, gp] = document.querySelectorAll('.msheet .cmf input')
    expect([name.value, xp.value, gp.value]).toEqual(['My iron spot', '45,000', ''])
    expect(document.querySelector('.msheet-apply').textContent).toContain('My iron spot')
  })

  it('keeps your own methods on a tab of their own, next to the lists', async () => {
    const w = open(planGoal(goal).segments)
    await w.find('.rtl-card.is-pick').trigger('click')
    const tabs = [...document.querySelectorAll('.msheet-tabs button')]
    expect(tabs.map((t) => t.textContent)).toEqual([expect.stringContaining('Recommended'), expect.stringContaining('All training methods'), expect.stringContaining('Your own')])
    expect(document.querySelector('.msheet .cmf')).toBeNull()
    tabs[2].click()
    await nextTick()
    expect(document.querySelector('.msheet .cmf')).toBeTruthy()
    expect(document.querySelector('.msheet .mpick')).toBeNull()
    tabs[0].click()
    await nextTick()
    expect(document.querySelector('.msheet .cmf')).toBeNull()
  })

  it('opens a step that is your own method on the Your own tab', async () => {
    const overrides = setOverrideRange([], 20, 40, 'custom', { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: null })
    const plan = planGoal({ ...goal, overrides })
    const w = open(plan.segments)
    await w.findAll('.rtl-card.is-pick')[plan.segments.findIndex((s) => s.method?.custom)].trigger('click')
    expect(document.querySelector('.msheet-tabs button.active').textContent).toContain('Your own')
  })

  it('moves the levels up to the level your own method needs, and lets them reach 99 past the goal', async () => {
    const plan = planGoal(goal) // a goal of level 60
    const w = open(plan.segments)
    await w.find('.rtl-card.is-pick').trigger('click')
    document.querySelector('.msheet-tabs button:nth-child(3)').click()
    await nextTick()
    const inputs = [...document.querySelectorAll('.msheet .cmf input')]
    await type(inputs[0], 'Deep mine')
    await type(inputs[1], '80000')
    await type(inputs.find((i) => i.getAttribute('placeholder') === 'Optional' && i !== inputs[2]), '80')
    const [from, to] = document.querySelectorAll('.msheet-apply select')
    expect(from.value).toBe('80')
    expect([...to.options].map((o) => Number(o.value)).at(-1)).toBe(99)
  })

  it('searches every method of the skill, and clears with Escape', async () => {
    const w = open(planGoal(goal).segments)
    await w.find('.rtl-card.is-pick').trigger('click')
    const box = document.querySelector('.msheet-find input')
    await type(box, 'copper')
    const names = [...document.querySelectorAll('.msheet .mpick-name b')].map((b) => b.textContent)
    expect(names.length).toBeGreaterThan(0)
    expect(names.some((n) => /copper/i.test(n))).toBe(true)
    await type(box, 'zzzz nothing like it')
    expect(document.querySelector('.msheet-body').textContent).toContain('No method matches')
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(box.value).toBe('')
    expect(sheet()).toBeTruthy()
  })

  it('finds a saved method of your own in the search and opens it ready to use', async () => {
    const { useCustomMethods } = await import('@/composables/useCustomMethods')
    useCustomMethods().save('Mining', { name: 'My secret vein', xpPerHour: 52_000, gpPerHour: 10_000, intensity: 'Low', minLevel: 30, note: '' })
    const w = open(planGoal(goal).segments)
    await w.find('.rtl-card.is-pick').trigger('click')
    await type(document.querySelector('.msheet-find input'), 'secret')
    expect(document.querySelector('.msheet-own-found').textContent).toContain('My secret vein')
    document.querySelector('.msheet-own-found .mpick-row').click()
    await nextTick()
    expect(document.querySelector('.msheet-find input').value).toBe('')
    expect(document.querySelector('.msheet-apply').textContent).toContain('My secret vein')
  })
})
