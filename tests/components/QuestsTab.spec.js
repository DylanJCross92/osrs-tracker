// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
vi.mock('@/composables/useRequirements', () => ({
  useRequirements: () => ({ confirmations, setQuestDone: vi.fn(), setMany: vi.fn() }),
}))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null) }) }))
vi.mock('@/composables/useAccountType', () => ({ useAccountType: () => ({ members: ref(true) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/components/NewTag.vue', () => ({ default: { template: '<i />' } }))

import QuestsTab from '@/components/tracker/QuestsTab.vue'

const stubs = { Teleport: true, QuestDetail: { props: ['r'], template: '<div class="detail-stub">{{ r.name }}</div>' }, QuestScrollIcon: true, RouterLink: { template: '<a><slot /></a>' } }
let wrapper
afterEach(() => wrapper?.unmount())

describe('the quest list', () => {
  it('loads the list 40 at a time instead of all at once', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    expect(wrapper.findAll('.tq-row')).toHaveLength(40)
    await wrapper.find('.tq-more button').trigger('click')
    expect(wrapper.findAll('.tq-row')).toHaveLength(80)
  })

  it('shows the details of a quest when its row is pressed, and again for another', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    await wrapper.findAll('.tq-open')[0].trigger('click')
    await flushPromises()
    const first = wrapper.findAll('.tq-row')[0].find('b').text()
    expect(wrapper.find('.detail-stub').text()).toBe(first)
    await wrapper.findAll('.tq-open')[1].trigger('click')
    expect(wrapper.find('.detail-stub').text()).toBe(wrapper.findAll('.tq-row')[1].find('b').text())
  })

  it('opens the details in place under the quest, one at a time, and closes them when pressed again', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    const rows = () => wrapper.findAll('.tq-row')
    await rows()[2].find('.tq-open').trigger('click')
    expect(rows()[2].find('.tq-detail .detail-stub').exists()).toBe(true)
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
    await rows()[3].find('.tq-open').trigger('click')
    expect(wrapper.findAll('.detail-stub')).toHaveLength(1)
    expect(rows()[3].find('.tq-detail').exists()).toBe(true)
    await rows()[3].find('.tq-open').trigger('click')
    expect(wrapper.find('.detail-stub').exists()).toBe(false)
  })

  it('counts what is done, and the Done filter lists only those', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    const total = Number(wrapper.find('.tq-pills button').find('small').text())
    expect(total).toBeGreaterThan(100)
    expect(wrapper.findAll('.tq-pills button').at(-1).text()).toContain('Done0')
    await wrapper.findAll('.tq-pills button').at(-1).trigger('click')
    expect(wrapper.find('.acc-empty').exists()).toBe(true)
  })

  it('is one list, in the order picked, unless grouping is asked for', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    expect(wrapper.find('.tq-sec-head').exists()).toBe(false)
    const sort = wrapper.find('.tq-ctl select[aria-label="Sort quests"]')
    expect(sort.findAll('option').map((o) => o.element.value)).toEqual(['az', 'useful', 'short', 'long', 'easy', 'hard', 'qp', 'xp'])
    await sort.setValue('hard')
    const hardest = wrapper.findAll('.tq-row')[0].find('.tq-diff').text()
    expect(['Special', 'Grandmaster']).toContain(hardest)
    await sort.setValue('easy')
    expect(wrapper.findAll('.tq-row')[0].find('.tq-diff').text()).toBe('Novice')
    await wrapper.find('.tq-filter-btn').trigger('click')
    await wrapper.findAll('.tq-filters select').at(-1).setValue('type')
    expect(wrapper.findAll('.tq-sec-head').length).toBeGreaterThan(1)
  })

  it('filters the list as you type, with no suggestion list', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    await wrapper.find('.trk-search input').setValue('dragon slayer')
    const names = wrapper.findAll('.tq-row .tq-name b').map((b) => b.text())
    expect(names.length).toBeGreaterThan(0)
    expect(names.every((n) => n.toLowerCase().includes('dragon slayer'))).toBe(true)
    expect(wrapper.find('.trk-sugg').exists()).toBe(false)
    await wrapper.find('.trk-search input').setValue('zzzz nothing')
    expect(wrapper.find('.acc-empty').exists()).toBe(true)
  })
})
