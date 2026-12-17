// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'

const goals = ref([])
const plans = { n: 0 }
vi.mock('@/composables/useItemGoals', () => ({ useItemGoals: () => ({ goals }) }))
vi.mock('@/utils/plannerTools', () => ({ listSavedPlans: () => Array.from({ length: plans.n }, (_, i) => ({ id: i })) }))

import PlannerTabs from '@/components/planner/PlannerTabs.vue'

const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' } }

describe('the planner tabs', () => {
  beforeEach(() => {
    goals.value = []
    plans.n = 0
  })

  it('shows no number while there is nothing', () => {
    const w = mount(PlannerTabs, { global: { stubs } })
    expect(w.text()).toBe('PlansItem goals')
  })

  it('shows how many plans and item goals there are', async () => {
    plans.n = 3
    goals.value = [{ id: 'a' }]
    const w = mount(PlannerTabs, { global: { stubs } })
    expect(w.text()).toContain('Plans (3)')
    expect(w.text()).toContain('Item goals (1)')
    goals.value = [{ id: 'a' }, { id: 'b' }]
    await nextTick()
    expect(w.text()).toContain('Item goals (2)')
  })

  it('reads the plans again when told they changed', async () => {
    plans.n = 2
    const w = mount(PlannerTabs, { props: { refresh: 2 }, global: { stubs } })
    expect(w.text()).toContain('Plans (2)')
    plans.n = 1
    await w.setProps({ refresh: 1 })
    expect(w.text()).toContain('Plans (1)')
  })
})
