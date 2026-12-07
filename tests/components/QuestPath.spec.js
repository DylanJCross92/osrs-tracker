// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
const setQuestDone = vi.fn()
vi.mock('@/composables/useRequirements', () => ({
  useRequirements: () => ({ confirmations, setQuestDone, setMany: vi.fn() }),
}))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import QuestPath from '@/components/tracker/QuestPath.vue'

const stubs = { TrackerSearch: true, PlanLevels: true, QuestScrollIcon: true, Teleport: true, QuestDetail: { props: ['r'], emits: ['toggle', 'route'], template: '<div class="detail-stub">{{ r.name }}<button class="stub-route" @click="$emit(\'route\')" /></div>' } }
let wrapper
beforeEach(() => {
  localStorage.setItem('tickgains-planner-prefs-v1', JSON.stringify({ questPath: { target: 'monkey-madness-ii', ticks: [] } }))
})
afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
})

describe('the quest route', () => {
  it('offers to plan a route when none is chosen', async () => {
    localStorage.clear()
    vi.resetModules()
    const { default: Fresh } = await import('@/components/tracker/QuestPath.vue')
    wrapper = mount(Fresh, { global: { stubs } })
    expect(wrapper.text()).toContain('Plan a route to a quest')
    expect(wrapper.find('.qpl').exists()).toBe(false)
  })

  it('lists every step as a small card with the first one open, like the planner route, each with its time', async () => {
    vi.resetModules()
    const { default: Route } = await import('@/components/tracker/QuestPath.vue')
    wrapper = mount(Route, { global: { stubs } })
    const stops = wrapper.findAll('.qpl-stop')
    expect(stops.length).toBe(12)
    expect(stops[0].find('.qpl-badge').text()).toBe('Do this now')
    expect(stops[0].find('.qpl-card').classes()).toContain('open')
    expect(stops[1].find('.qpl-card').classes()).not.toContain('open')
    expect(wrapper.text()).not.toContain('Show 4 more')
    expect(stops[0].find('.qpl-time').text()).toMatch(/min|h/)
    expect(wrapper.find('.qp-time').text()).toContain('left')
  })

  it('opens another card, closing the first, and marks the quest done from inside it', async () => {
    vi.resetModules()
    const { default: Route } = await import('@/components/tracker/QuestPath.vue')
    wrapper = mount(Route, { global: { stubs } })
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

  it('has two clear controls: change the quest, and remove the route', async () => {
    vi.resetModules()
    const { default: Route } = await import('@/components/tracker/QuestPath.vue')
    wrapper = mount(Route, { global: { stubs } })
    const [change, remove] = wrapper.findAll('.qp-act')
    expect(change.text()).toBe('Change quest')
    expect(remove.text()).toBe('Remove route')
    // Change opens the search, and the same button cancels it.
    await change.trigger('click')
    expect(change.text()).toBe('Cancel')
    expect(wrapper.findComponent({ name: 'TrackerSearch' }).exists()).toBe(true)
    await change.trigger('click')
    expect(change.text()).toBe('Change quest')
    // Remove ends the route and leaves the invitation to plan another.
    await remove.trigger('click')
    expect(wrapper.find('.qpl').exists()).toBe(false)
    expect(wrapper.text()).toContain('Plan a route to a quest')
    expect(JSON.parse(localStorage.getItem('tickgains-planner-prefs-v1')).questPath).toBeUndefined()
  })
})
