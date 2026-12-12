// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
const setQuestDone = vi.fn()
const push = vi.fn()
vi.mock('@/composables/useRequirements', () => ({
  useRequirements: () => ({ confirmations, setQuestDone, setMany: vi.fn() }),
}))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))

const stubs = { PlanLevels: true, Teleport: true, QuestDetail: { props: ['r'], emits: ['toggle', 'route'], template: '<div class="detail-stub">{{ r.name }}<button class="stub-route" @click="$emit(\'route\')" /></div>' } }
const KEY = 'tickgains-planner-prefs-v1'
let wrapper
async function mountRoute(target = 'monkey-madness-ii') {
  vi.resetModules()
  const { default: Route } = await import('@/components/tracker/QuestRoute.vue')
  wrapper = mount(Route, { props: { target }, global: { stubs } })
  return wrapper
}
beforeEach(() => {
  push.mockClear()
  localStorage.setItem(KEY, JSON.stringify({ questGoals: [{ target: 'monkey-madness-ii', ticks: [] }] }))
})
afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
})

describe('the route to one quest goal', () => {
  it('lists every step as a small card with the first one open, like the planner route, each with its time', async () => {
    await mountRoute()
    const stops = wrapper.findAll('.qpl-stop')
    expect(stops.length).toBe(12)
    expect(stops[0].find('.qpl-badge').text()).toBe('Do this now')
    expect(stops[0].find('.qpl-card').classes()).toContain('open')
    expect(stops[1].find('.qpl-card').classes()).not.toContain('open')
    expect(stops[0].find('.qpl-time').text()).toMatch(/min|h/)
    expect(wrapper.find('.qp-time').text()).toContain('left')
  })

  it('opens another card, closing the first, and marks the quest done from inside it', async () => {
    await mountRoute()
    await wrapper.findAll('.qpl-head')[1].trigger('click')
    expect(wrapper.findAll('.qpl-card.open')).toHaveLength(1)
    expect(wrapper.findAll('.qpl-stop')[1].find('.qpl-card').classes()).toContain('open')
    await wrapper.find('.qpl-body .btn-primary').trigger('click')
    expect(setQuestDone).toHaveBeenCalled()
    // "Quest details" opens the quest over the page, and closes again, without leaving it.
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
    await wrapper.find('.qpl-body .btn-text').trigger('click')
    expect(wrapper.find('.qpm-card').exists()).toBe(true)
    expect(wrapper.find('.detail-stub').text()).toContain(wrapper.findAll('.qpl-name')[1].text())
    await wrapper.find('.qpm-card .share-modal-header .btn-text').trigger('click')
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
  })

  it('removes the goal and goes back to the tracker', async () => {
    await mountRoute()
    expect(wrapper.find('.qp-act').text()).toBe('Remove goal')
    await wrapper.find('.qp-act').trigger('click')
    expect(JSON.parse(localStorage.getItem(KEY)).questGoals).toBeUndefined()
    expect(push).toHaveBeenCalledWith({ name: 'quests' })
  })

  it('offers to add a quest that is not a goal yet, and keeps the other goals', async () => {
    localStorage.setItem(KEY, JSON.stringify({ questGoals: [{ target: 'dragon-slayer-ii', ticks: [] }] }))
    await mountRoute('monkey-madness-ii')
    expect(wrapper.find('.qp-act').exists()).toBe(false)
    await wrapper.find('.qp-add').trigger('click')
    expect(JSON.parse(localStorage.getItem(KEY)).questGoals.map((g) => g.target)).toEqual(['dragon-slayer-ii', 'monkey-madness-ii'])
    expect(wrapper.find('.qp-act').text()).toBe('Remove goal')
  })
})
