// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

const confirmations = ref({})
const setQuestDone = vi.fn()
vi.mock('@/composables/useRequirements', () => ({ useRequirements: () => ({ confirmations, setQuestDone, setDiaryDone: vi.fn(), setMany: vi.fn() }) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ levels: ref(null), xp: ref(null), player: ref(null), loading: ref(false), error: ref(''), load: vi.fn(), clear: vi.fn() }) }))
vi.mock('@/composables/useAccountType', () => ({ useAccountType: () => ({ members: ref(true), build: ref('main') }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn().mockResolvedValue([]) } }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const stubs = {
  PlannerPlayerBox: true,
  QuestScrollIcon: true,
  Teleport: true,
  QuestDetail: { props: ['r'], emits: ['toggle', 'route'], template: '<div class="detail-stub">{{ r.name }}</div>' },
}
let wrapper
async function mountSuggest() {
  vi.useFakeTimers()
  wrapper = mount((await import('@/components/tracker/TrackerSuggest.vue')).default, { props: { tab: 'next' }, global: { stubs } })
  await vi.advanceTimersByTimeAsync(600)
  await flushPromises()
}
beforeEach(() => {
  setQuestDone.mockClear()
  localStorage.clear()
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

describe('the Do these next cards', () => {
  it('open the quest details from the title, which covers the whole card, and from Details', async () => {
    await mountSuggest()
    const cards = wrapper.findAll('.trk-pick')
    expect(cards.length).toBeGreaterThan(0)
    const name = cards[0].find('.trk-pick-title b').text()
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
    await cards[0].find('.trk-pick-open').trigger('click')
    expect(wrapper.find('.detail-stub').text()).toBe(name)
    await wrapper.find('.qpm-card .share-modal-header .btn-text').trigger('click')
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
    await cards[0].find('.trk-pick-more').trigger('click')
    expect(wrapper.find('.detail-stub').text()).toBe(name)
  })

  it('mark the quest done from the button without opening the details', async () => {
    await mountSuggest()
    const card = wrapper.findAll('.trk-pick')[0]
    await card.find('.trk-pick-actions .btn').trigger('click')
    expect(setQuestDone).toHaveBeenCalledWith(card.find('.trk-pick-title b').text(), true)
    expect(wrapper.find('.qpm-card').exists()).toBe(false)
  })
})
