// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { FARMING_GUIDE } from '@/data/guides/farming'
import { planFor } from '@/utils/guides'
import GuidePlan from '@/components/guides/GuidePlan.vue'

describe('guide plan', () => {
  it('keeps a stop that is not open yet in its place, as one quiet line saying why', () => {
    const level = 12
    const plan = planFor(FARMING_GUIDE, { ctx: { levels: { Farming: level }, confirmations: {} }, level, routeId: 'standard' })
    const wrapper = mount(GuidePlan, {
      props: { guide: FARMING_GUIDE, plan, modelValue: 'standard', level },
      global: { stubs: { RequirementList: true, GuideSpotDetail: true } },
    })
    const items = wrapper.findAll('.gp-step')
    expect(items).toHaveLength(plan.list.length)
    const later = wrapper.findAll('.gp-step.is-later')
    expect(later.length).toBeGreaterThan(0)
    expect(later[0].text()).toContain('Lumbridge')
    expect(later[0].text()).toContain('Needs 15 Farming')
    // No patch details for it, and it takes no step number.
    expect(later[0].find('.gp-do').exists()).toBe(false)
    expect(later[0].find('.gp-n').text()).not.toMatch(/\d/)
  })
})
