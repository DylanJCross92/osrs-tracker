// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
vi.mock('@/composables/useRequirements', () => ({ useRequirements: () => ({ confirmations, setQuestDone: vi.fn(), setMany: vi.fn() }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }), RouterLink: { props: ['to'], template: '<a class="rl" :data-slug="to.params.slug"><slot /></a>' } }))

const stubs = { TrackerSearch: true, QuestScrollIcon: true, QuestRoute: { props: ['target', 'embedded'], template: '<div class="route-stub">{{ target }}</div>' }, RouterLink: { props: ['to'], template: '<a class="rl" :data-slug="to.params.slug"><slot /></a>' } }
const KEY = 'tickgains-planner-prefs-v1'
let wrapper
async function mountGoals(goals) {
  localStorage.setItem(KEY, JSON.stringify(goals ? { questGoals: goals.map((target) => ({ target, ticks: [] })) } : {}))
  vi.resetModules()
  const { default: Goals } = await import('@/components/tracker/QuestGoals.vue')
  wrapper = mount(Goals, { global: { stubs } })
  return wrapper
}
beforeEach(() => localStorage.clear())
afterEach(() => wrapper?.unmount())

describe('the quest goals', () => {
  it('shows only the picker when there are no goals', async () => {
    await mountGoals(null)
    expect(wrapper.find('.qg-item').exists()).toBe(false)
    expect(wrapper.find('.qp-pick').exists()).toBe(true)
    expect(wrapper.text()).toContain('Add a quest goal')
  })

  it('lists each goal as one line with what is left, closed until opened', async () => {
    await mountGoals(['monkey-madness-ii', 'dragon-slayer-ii'])
    const rows = wrapper.findAll('.qg-item')
    expect(rows).toHaveLength(2)
    expect(rows[0].find('.qg-name').text()).toBe('Monkey Madness II')
    expect(rows[0].find('.qg-sum').text()).toMatch(/0 of 12 quests/)
    expect(rows[0].find('.qg-sum').text()).toMatch(/to train/)
    expect(rows[0].find('.qg-row').attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('.route-stub').exists()).toBe(false)
    // The picker is out of the way until asked for.
    expect(wrapper.find('.qp-pick').exists()).toBe(false)
  })

  it('opens a goal into its plan, and several can be open at once', async () => {
    await mountGoals(['monkey-madness-ii', 'dragon-slayer-ii'])
    await wrapper.findAll('.qg-row')[0].trigger('click')
    expect(wrapper.findAll('.route-stub').map((r) => r.text())).toEqual(['monkey-madness-ii'])
    expect(wrapper.findAll('.qg-row')[0].attributes('aria-expanded')).toBe('true')
    await wrapper.findAll('.qg-row')[1].trigger('click')
    expect(wrapper.findAll('.route-stub')).toHaveLength(2)
    await wrapper.findAll('.qg-row')[0].trigger('click')
    expect(wrapper.findAll('.route-stub').map((r) => r.text())).toEqual(['dragon-slayer-ii'])
  })

  it('starts a lone goal open', async () => {
    await mountGoals(['monkey-madness-ii'])
    expect(wrapper.find('.route-stub').text()).toBe('monkey-madness-ii')
  })

  it('adds another goal from the picker, which then closes, opens the new goal and leaves out quests that are goals already', async () => {
    await mountGoals(['monkey-madness-ii'])
    await wrapper.find('.qg-head .btn').trigger('click')
    expect(wrapper.find('.qp-pick').exists()).toBe(true)
    const names = wrapper.findAll('.qp-pop button b').map((b) => b.text())
    expect(names).not.toContain('Monkey Madness II')
    expect(names.length).toBeGreaterThan(0)
    await wrapper.find('.qp-pop button').trigger('click')
    expect(wrapper.findAll('.qg-item')).toHaveLength(2)
    expect(wrapper.find('.qp-pick').exists()).toBe(false)
    expect(wrapper.findAll('.route-stub')).toHaveLength(2)
  })

  it('offers the whole quest cape, and a goal of it is a row of its own', async () => {
    await mountGoals(null)
    await wrapper.find('.qp-cape-go').trigger('click')
    expect(wrapper.find('.qg-item .qg-name').text()).toBe('Quest cape')
    await wrapper.find('.qg-head .btn').trigger('click')
    expect(wrapper.find('.qp-cape').exists()).toBe(false)
  })
})
