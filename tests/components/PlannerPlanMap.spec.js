// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { getMethod } from '@/data/trainingMethods'
import PlannerPlanMap from '@/components/planner/PlannerPlanMap.vue'

const step = (skill, methodId, startLevel, endLevel) => ({ id: `${skill}:${startLevel}`, skill, seg: { startLevel, endLevel, hours: 3, method: getMethod(methodId) } })

describe('plan map', () => {
  it('lists every step, greys the ones with no place and opens the current step, and a click closes it', async () => {
    const wrapper = mount(PlannerPlanMap, {
      props: { steps: [step('Agility', 'agility-gnome', 1, 10), step('Herblore', 'herblore-prayer-pots', 15, 40)] },
      global: { stubs: { GuideMap: true, PlannerLevelScope: true, GuideSpotDetail: true, GuidePlan: true, RouterLink: true } },
    })
    const rows = wrapper.findAll('.ppm-step')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Tree Gnome Stronghold')
    expect(rows[1].classes()).toContain('is-none')
    expect(rows[1].text()).toContain('no map for this yet')
    expect(rows[1].find('button').attributes('disabled')).toBeDefined()
    // The step being worked on is open from the start; a click closes it again.
    expect(rows[0].find('.ppm-detail').exists()).toBe(true)
    await rows[0].find('button').trigger('click')
    expect(rows[0].find('.ppm-detail').exists()).toBe(false)
  })
})
