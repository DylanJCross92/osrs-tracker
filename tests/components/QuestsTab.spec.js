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

const stubs = { TrackerSearch: true, QuestDetail: { props: ['r'], template: '<div class="detail-stub">{{ r.name }}</div>' }, QuestScrollIcon: true, RouterLink: { template: '<a><slot /></a>' } }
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

  it('counts what is done, and the Done filter lists only those', async () => {
    wrapper = mount(QuestsTab, { global: { stubs } })
    const total = Number(wrapper.find('.tq-pills button').find('small').text())
    expect(total).toBeGreaterThan(100)
    expect(wrapper.findAll('.tq-pills button').at(-1).text()).toContain('Done0')
    await wrapper.findAll('.tq-pills button').at(-1).trigger('click')
    expect(wrapper.find('.acc-empty').exists()).toBe(true)
  })
})
