// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player: ref(null), xp: ref(null) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import PlanLevels from '@/components/tracker/PlanLevels.vue'

const stubs = { Teleport: true, RouterLink: { props: ['to'], template: '<a class="link"><slot /></a>' } }
let wrapper
afterEach(() => wrapper?.unmount())
const mountIt = (skills) => mount(PlanLevels, { props: { req: { skills, quests: [] }, name: 'Monkey Madness II levels' }, global: { stubs } })

describe('Plan these levels', () => {
  it('shows the plan over the page rather than leaving it, and closes again', async () => {
    wrapper = mountIt({ Slayer: 69, Crafting: 70 })
    expect(wrapper.find('.pl-card').exists()).toBe(false)
    await wrapper.find('button.btn-primary').trigger('click')
    expect(wrapper.find('.pl-title').text()).toBe('Monkey Madness II')
    const rows = wrapper.findAll('.pl-rows li')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Level 1')
    expect(wrapper.find('.pl-sum').text()).toMatch(/2 skills to train/)
    expect(wrapper.find('.pl-foot a.link').exists()).toBe(true)
    await wrapper.find('.pl-foot .btn-ghost').trigger('click')
    expect(wrapper.find('.pl-card').exists()).toBe(false)
  })

  it('says so when every level is already had', () => {
    wrapper = mountIt({})
    expect(wrapper.find('.trk-plan').exists()).toBe(false)
  })
})
