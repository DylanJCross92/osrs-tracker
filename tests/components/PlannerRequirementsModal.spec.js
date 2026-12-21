import { describe, expect, it } from 'vitest'
import { computed } from 'vue'
import { mount, RouterLinkStub } from '@vue/test-utils'
import PlannerRequirementsModal from '@/components/planner/PlannerRequirementsModal.vue'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { requirementsFor } from '@/data/methodRequirements'

// A method that asks for a level in another skill, so a player below it is missing something.
const method = TRAINING_METHODS.find((m) => m.requirements && requirementsFor(m).some((r) => r.kind === 'skill'))

describe('the requirements window', () => {
  it('lists each skill with the methods it uses and what is missing, and closes', async () => {
    const needed = requirementsFor(method).find((r) => r.kind === 'skill')
    const plan = { segments: [{ method }] }
    const wrapper = mount(PlannerRequirementsModal, {
      props: { skills: [{ skill: method.skill, plan }] },
      global: { provide: { [plannerRequirementContext]: computed(() => ({ levels: { [needed.skill]: 1 }, planned: {}, plannedQuests: [], confirmations: {} })) }, stubs: { RouterLink: RouterLinkStub, Teleport: true } },
      attachTo: document.body,
    })
    expect(wrapper.text()).toContain('Requirements you may be missing')
    expect(wrapper.text()).toContain(method.skill)
    expect(wrapper.text()).toContain(method.name)
    expect(wrapper.text()).toContain('Requirement missing')
    await wrapper.find('button[aria-label="Close"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
