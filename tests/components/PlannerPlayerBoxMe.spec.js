// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { ref } from 'vue'
import { mount } from '@vue/test-utils'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'

const ownName = ref('Zed')
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName }) }))
vi.mock('@/utils/time', () => ({ formatRelative: () => '1h' }))

const player = { username: 'zed', displayName: 'Zed', mode: 'main', latest: { overallLevel: 1500, overallXp: 1000, capturedAt: 'x' } }
const stubs = { RouterLink: { template: '<a><slot /></a>' }, PlayerAvatar: true, MyPlayerPicker: true, RecentPlayers: true, PlayerSuggestRow: true, HardcoreTag: true }
let wrapper
afterEach(() => wrapper?.unmount())

describe('the player box for your own player', () => {
  it('shrinks to one line, with a way to look up someone else', async () => {
    wrapper = mount(PlannerPlayerBox, { props: { player }, global: { stubs } })
    expect(wrapper.find('.pt-me').exists()).toBe(true)
    expect(wrapper.find('.pt-player').exists()).toBe(false)
    await wrapper.find('.pt-me-other').trigger('click')
    expect(wrapper.emitted('change')).toBeTruthy()
  })

  it('shows the full card, with a way back, for someone else', () => {
    ownName.value = 'Alpha'
    wrapper = mount(PlannerPlayerBox, { props: { player }, global: { stubs } })
    expect(wrapper.find('.pt-me').exists()).toBe(false)
    expect(wrapper.find('.pt-back').exists()).toBe(true)
    ownName.value = 'Zed'
  })

  it('keeps the full card when the box belongs to one plan (no popover)', () => {
    wrapper = mount(PlannerPlayerBox, { props: { player, popover: false }, global: { stubs } })
    expect(wrapper.find('.pt-me').exists()).toBe(false)
  })
})
