import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PlannerPath from '@/components/planner/PlannerPath.vue'

// A skill that is done keeps the path it was trained with, open, with a button to fold it away.
const goal = { skill: 'Agility', currentXp: 0, targetXp: 13_034_431 }
const plan = { remainingXp: 0, questList: [], hours: 0, segments: [], currentXp: 13_034_431, targetXp: 13_034_431 }
const route = { segments: [{ startLevel: 1, endLevel: 99, fromXp: 0, toXp: 13_034_431, method: { name: 'Rooftops' } }] }
const progress = { per: [{ done: true, pct: 1, liveLevel: 99, targetLevel: 99 }] }

function mountPath(doneRoutes) {
  return mount(PlannerPath, {
    props: { goals: [goal], plans: [plan], progress, doneRoutes },
    global: { stubs: { PlannerRoute: { props: ['segments'], template: '<ol class="route-stub"><li v-for="s in segments" :key="s.startLevel">{{ s.method.name }} {{ s.done }}</li></ol>' }, PlannerPathDetails: true, RouterLink: true, ShareRouteModal: true, ShareIcon: true } },
  })
}

describe('the path of a finished skill', () => {
  it('shows the steps as done, open, and can fold them away', async () => {
    const w = mountPath([route])
    expect(w.find('.route-stub').text()).toContain('Rooftops true')
    expect(w.find('.path-done-toggle').text()).toContain('Hide the path you trained')
    await w.find('.path-done-toggle').trigger('click')
    expect(w.find('.route-stub').exists()).toBe(false)
    expect(w.find('.path-done-toggle').text()).toContain('Show the path you trained')
    await w.find('.path-done-toggle').trigger('click')
    expect(w.find('.route-stub').exists()).toBe(true)
  })

  it('has no button when no route was kept', () => {
    expect(mountPath([null]).find('.path-done-toggle').exists()).toBe(false)
  })
})
