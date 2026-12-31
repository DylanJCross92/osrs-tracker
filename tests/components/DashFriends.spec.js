// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'

const list = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { list: (...a) => list(...a) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
const selected = { value: { username: 'dylan' } }
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, selectedProfile: selected }) }))
const route = reactive({ query: {} })
const replace = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ replace }) }))

import DashFriends from '@/components/dashboard/DashFriends.vue'
import { resetFriends } from '@/composables/useFriends'

// The window itself is tested on its own; here it is only a marker that it opened.
const stubs = { PlayerAvatar: { props: ['name'], template: '<span class="av-stub" />' }, RouterLink: { props: ['to'], template: '<a><slot /></a>' }, FriendsModal: { emits: ['close'], template: '<div class="modal-stub"><button class="close" @click="$emit(\'close\')" /></div>' } }
const me = { username: 'dylan', displayName: 'Dylan', mode: 'main' }
const none = { incoming: [], outgoing: [] }
const friend = (n, xp) => ({ username: n, displayName: n, mode: 'main', overallLevel: 1500, weekGain: xp })
const mountIt = async () => {
  const w = mount(DashFriends, { global: { stubs } })
  await flushPromises()
  return w
}

describe('the Friends card on the home page', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    replace.mockReset()
    route.query = {}
  })

  it('shows a skeleton while loading', () => {
    list.mockReturnValue(new Promise(() => {}))
    const w = mount(DashFriends, { global: { stubs } })
    expect(w.find('.dash-sk').exists()).toBe(true)
  })

  it('lists the top friends this week as a plain list, says how many more, and opens the friends window from one button', async () => {
    list.mockResolvedValue({ me, requests: none, invited: { total: 2, waiting: 1, joined: [] }, friends: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n, i) => friend(n, 7000 - i * 1000)) })
    const w = await mountIt()
    expect(w.findAll('.dfr-list li')).toHaveLength(5)
    expect(w.find('.dfr-list li .dfr-xp').text()).toBe('+7K')
    expect(w.find('.dfr-more').text()).toBe('and 2 more')
    expect(w.text()).toContain('1 friend has signed up and not claimed yet')
    expect(w.find('.modal-stub').exists()).toBe(false)
    // Managing friends is the 3-dot button in the corner, not a button at the bottom.
    expect(w.find('.dfr-invite button').exists()).toBe(false)
    const btn = w.find('.dfr-dots')
    expect(btn.attributes('aria-label')).toBe('Manage friends')
    await btn.trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
    await w.find('.modal-stub .close').trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(false)
  })

  it('asks for the friends of the profile being used, since an account can own several', async () => {
    list.mockResolvedValue({ me, requests: none, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    await mountIt()
    expect(list).toHaveBeenCalledWith('dylan')
  })

  it('shows each friend with their profile picture', async () => {
    list.mockResolvedValue({ me, requests: none, invited: { total: 0, waiting: 0, joined: [] }, friends: [{ username: 'mira', displayName: 'Mira', mode: 'main', weekGain: 5000 }] })
    const w = await mountIt()
    expect(w.find('.dfr-list li .dfr-av').exists()).toBe(true)
  })

  it('invites you to add a friend when there are none yet', async () => {
    list.mockResolvedValue({ me, requests: none, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    const w = await mountIt()
    expect(w.find('.dfr-list').exists()).toBe(false)
    expect(w.text()).toContain('No friends yet')
    const btn = w.find('.dfr-invite button')
    expect(btn.text()).toBe('Add a friend')
    expect(btn.classes()).toContain('btn-primary')
    await btn.trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
  })

  it('points to friend requests that are waiting, and opens the window from it', async () => {
    list.mockResolvedValue({ me, requests: { incoming: [{ id: 1 }, { id: 2 }], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    const w = await mountIt()
    expect(w.find('.dfr-req').text()).toContain('2 friend requests waiting')
    await w.find('.dfr-req').trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
  })

  it('opens the window straight away from a link in a notice or email (/?friends=1) and tidies the address', async () => {
    route.query = { friends: '1' }
    list.mockResolvedValue({ me, requests: none, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    const w = await mountIt()
    expect(w.find('.modal-stub').exists()).toBe(true)
    expect(replace).toHaveBeenCalledWith({ query: {} })
  })

  it('shows nothing without a claimed profile, or when the list cannot be loaded', async () => {
    list.mockResolvedValueOnce({ me: null, requests: none, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    expect((await mountIt()).find('section').exists()).toBe(false)
    resetFriends()
    list.mockRejectedValueOnce(new Error('down'))
    expect((await mountIt()).find('section').exists()).toBe(false)
  })
})
