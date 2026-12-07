// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FarmingRunsSetting from '@/components/planner/FarmingRunsSetting.vue'

describe('farming runs setting', () => {
  it('lists every kind of patch with the usual amount to start', () => {
    const w = mount(FarmingRunsSetting, { props: { level: 99 } })
    const names = w.findAll('.frs-name').map((n) => n.text())
    expect(names.length).toBe(7)
    expect(names[0]).toContain('Herb runs')
    expect(w.text()).toContain('XP a day at level 99')
  })

  it('does not offer more runs than a crop can keep up with', () => {
    const w = mount(FarmingRunsSetting, { props: { level: 99 } })
    // Hardwood trees take days to grow: no "twice a day" for them.
    const hardwood = w.findAll('.frs-row')[3]
    expect(hardwood.text()).toContain('Hardwood trees')
    expect(hardwood.text()).not.toContain('Twice a day')
  })

  it('says the new amounts when one is changed, and can go back to the usual ones', async () => {
    const w = mount(FarmingRunsSetting, { props: { level: 99, modelValue: { herb: 2 } } })
    expect(w.text()).toContain('Back to the usual runs')
    await w.findAll('button.btn-text').find((b) => b.text().includes('Back to the usual')).trigger('click')
    expect(w.emitted('update:modelValue').at(-1)).toEqual([null])
  })

  it('has quick picks for the fastest and the cheapest crop on every kind of patch', async () => {
    const w = mount(FarmingRunsSetting, { props: { level: 99 } })
    await w.findAll('button.btn-text').find((b) => b.text().includes('Fastest')).trigger('click')
    // With no prices loaded the fastest crop is still known: the one with the most XP a day.
    expect(w.emitted('update:modelValue').at(-1)[0].pick).toMatchObject({ herb: 'Torstol', tree: 'Magic', fruit: 'Dragonfruit' })
  })
})
