// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const list = vi.fn()
const activity = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { list: (...a) => list(...a) } }))
vi.mock('@/api/follows', () => ({ followsApi: { activity: (...a) => activity(...a), gz: vi.fn() } }))
const following = ref([])
vi.mock('@/composables/useFollowing', () => ({ useFollowing: () => ({ following }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, selectedProfile: { value: { username: 'dylan' } } }) }))

import DashActivity from '@/components/dashboard/DashActivity.vue'
import { resetFriends } from '@/composables/useFriends'

const stubs = { ThemedAvatar: { props: ['name'], template: '<span class="av-stub" />' }, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const me = { username: 'dylan', displayName: 'Dylan', mode: 'main' }
const none = { incoming: [], outgoing: [] }
const invited = { total: 0, waiting: 0, joined: [] }
const friend = (n) => ({ username: n, displayName: n, mode: 'main', overallLevel: 1500, weekGain: 1 })
const TODAY = '2026-12-10'
const line = (name, text, over = {}) => ({ username: name, displayName: name, day: TODAY, at: null, text, detail: '', ref: { type: 'skill_level', skill: 'Crafting', value: 70 }, cheers: 0, cheered: false, ...over })

const mountIt = async () => {
  const w = mount(DashActivity, { global: { stubs } })
  await flushPromises()
  return w
}

describe('the Activity card on the home page', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    activity.mockReset()
    following.value = []
    activity.mockResolvedValue({ today: TODAY, items: [] })
    list.mockResolvedValue({ me, requests: none, invited, friends: [] })
  })

  it('shows a skeleton while loading', () => {
    list.mockReturnValue(new Promise(() => {}))
    const w = mount(DashActivity, { global: { stubs } })
    expect(w.find('.dash-sk').exists()).toBe(true)
  })

  it('is its own card, with no tabs, and says what to do when there is nobody to follow', async () => {
    const w = await mountIt()
    expect(w.find('h2').text()).toBe('Activity')
    expect(w.find('[data-tab]').exists()).toBe(false)
    expect(w.text()).toContain('Add friends or follow players')
    expect(activity).not.toHaveBeenCalled()
  })

  it('mixes friends and followed players in one feed', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [friend('Mira')] })
    following.value = ['Mira', 'Stranger']
    activity.mockResolvedValue({ today: TODAY, items: [line('Mira', 'reached 70 Crafting'), line('Stranger', 'gained +1.2M XP', { ref: { type: 'xp_day', skill: '', value: 1 } })] })
    const w = await mountIt()
    // Everyone is asked for once, a friend who is also followed is not doubled.
    expect(activity).toHaveBeenCalledWith(['Mira', 'Stranger'])
    const rows = w.findAll('.fol-act')
    expect(rows).toHaveLength(2)
    // The lines carry no friend or following icon (they sit by names elsewhere, not in the timeline).
    expect(w.find('.is-relation').exists()).toBe(false)
    expect(rows[1].text()).toContain('+1.2M XP')
  })

  it('says so when nothing has happened this week', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [friend('Mira')] })
    const w = await mountIt()
    expect(w.text()).toContain('Nothing new from your friends or the players you follow this week.')
  })

  it('still shows what the players you follow did when the friends list cannot be loaded', async () => {
    list.mockRejectedValue(new Error('down'))
    following.value = ['Stranger']
    activity.mockResolvedValue({ today: TODAY, items: [line('Stranger', 'reached 70 Crafting')] })
    const w = await mountIt()
    expect(w.findAll('.fol-act')).toHaveLength(1)
  })
})
