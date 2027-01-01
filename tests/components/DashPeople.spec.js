// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'

const list = vi.fn()
const activity = vi.fn()
const feed = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { list: (...a) => list(...a) } }))
vi.mock('@/api/follows', () => ({ followsApi: { activity: (...a) => activity(...a), feed: (...a) => feed(...a), gz: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
const following = ref([])
vi.mock('@/composables/useFollowing', () => ({ useFollowing: () => ({ following }) }))
const selected = { value: { username: 'dylan' } }
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, selectedProfile: selected }) }))
const route = reactive({ query: {} })
const replace = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ replace }) }))

import DashPeople from '@/components/dashboard/DashPeople.vue'
import { resetFriends } from '@/composables/useFriends'

// The window itself is tested on its own; here it is only a marker that it opened.
const stubs = {
  PlayerAvatar: { props: ['name'], template: '<span class="av-stub" />' },
  ThemedAvatar: { props: ['name'], template: '<span class="av-stub" />' },
  PlayerBadge: true,
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
  FriendsModal: { emits: ['close'], template: '<div class="modal-stub"><button class="close" @click="$emit(\'close\')" /></div>' },
}
const me = { username: 'dylan', displayName: 'Dylan', mode: 'main' }
const none = { incoming: [], outgoing: [] }
const invited = { total: 0, waiting: 0, joined: [] }
const friend = (n, xp) => ({ username: n, displayName: n, mode: 'main', overallLevel: 1500, weekGain: xp })
const TODAY = '2026-12-10'
const line = (name, text, over = {}) => ({ username: name, displayName: name, day: TODAY, at: null, text, detail: '', ref: { type: 'skill_level', skill: 'Crafting', value: 70 }, cheers: 0, cheered: false, ...over })
const player = (name, weekGain) => ({ username: name, displayName: name, weekGain, dayGain: 0, badge: '', claimed: false })

const mountIt = async () => {
  const w = mount(DashPeople, { global: { stubs } })
  await flushPromises()
  return w
}
const tab = (w, key) => w.find(`[data-tab="${key}"]`)

describe('the Friends and Following card on the home page', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    activity.mockReset()
    feed.mockReset()
    replace.mockReset()
    route.query = {}
    following.value = []
    activity.mockResolvedValue({ today: TODAY, items: [] })
    feed.mockResolvedValue({ players: [] })
    list.mockResolvedValue({ me, requests: none, invited, friends: [] })
  })

  it('shows a skeleton while loading', () => {
    list.mockReturnValue(new Promise(() => {}))
    const w = mount(DashPeople, { global: { stubs } })
    expect(w.find('.dash-sk').exists()).toBe(true)
  })

  it('has a Friends and a Following tab, and no activity (that is its own card)', async () => {
    const w = await mountIt()
    // Plain words, none with a number, so the two look alike.
    expect(w.findAll('[data-tab]').map((b) => b.text())).toEqual(['Friends', 'Following'])
  })

  it('opens on the Friends tab, with a way to add one, when there are no friends and no follows', async () => {
    const w = await mountIt()
    expect(tab(w, 'friends').attributes('aria-pressed')).toBe('true')
    expect(w.text()).toContain('No friends yet')
    const btn = w.find('.dfr-invite button')
    expect(btn.text()).toBe('Add a friend')
    await btn.trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
    await w.find('.modal-stub .close').trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(false)
  })

  it('lists friends ranked by this week, in the same rows as the players you follow, with a dash when they gained nothing', async () => {
    list.mockResolvedValue({ me, requests: none, invited: { total: 2, waiting: 1, joined: [] }, friends: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n, i) => friend(n, i === 6 ? 0 : 7000 - i * 1000)) })
    const w = await mountIt()
    expect(tab(w, 'friends').attributes('aria-pressed')).toBe('true')
    expect(w.findAll('.fol-list li')).toHaveLength(3)
    expect(w.find('.fol-list li .fol-gain').text()).toBe('+7K')
    expect(w.find('.dfr-more').text()).toBe('and 4 more')
    expect(w.text()).toContain('1 friend has signed up and not claimed yet')
    // The card has no link to the compared page (it is in the Friends window)
    expect(w.text()).not.toContain('Compare skills with your friends')
  })

  it('keeps following separate: only players who are not friends, with a line saying what following is when there are none', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [friend('Mira', 5000)] })
    following.value = ['Mira', 'Stranger']
    feed.mockResolvedValue({ players: [player('Stranger', 2_000_000)] })
    const w = await mountIt()
    await tab(w, 'following').trigger('click')
    expect(feed).toHaveBeenCalledWith(['Stranger'])
    expect(activity).not.toHaveBeenCalled()
    expect(w.findAll('.fol-who').map((n) => n.text())).toEqual(['Stranger'])
    expect(w.find('.fol-gain').text()).toBe('+2M')

    following.value = []
    await flushPromises()
    expect(w.text()).toContain('Following is one way')
  })

  it('asks for the friends of the profile being used, since an account can own several', async () => {
    await mountIt()
    expect(list).toHaveBeenCalledWith('dylan')
  })

  it('shows each friend with their profile picture, and a dash when they gained nothing', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [friend('Mira', 5000), friend('Quiet', 0)] })
    const w = await mountIt()
    expect(w.findAll('.fol-list li .av-stub')).toHaveLength(2)
    expect(w.findAll('.fol-gain').map((g) => g.text())).toEqual(['+5K', '–'])
  })

  it('gives friends and the players you follow the same rows, with no caption under the tabs', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [friend('Mira', 5000)] })
    following.value = ['Stranger']
    feed.mockResolvedValue({ players: [player('Stranger', 10)] })
    const w = await mountIt()
    await tab(w, 'friends').trigger('click')
    expect(w.find('.fol-list li a').classes()).toContain('fol-card')
    expect(w.find('.dpl-sub').exists()).toBe(false)
    await tab(w, 'following').trigger('click')
    expect(w.find('.fol-list li a').classes()).toContain('fol-card')
    expect(w.find('.dpl-sub').exists()).toBe(false)
  })

  it('always opens on Friends, shows three players a tab, and has no compare link', async () => {
    list.mockResolvedValue({ me, requests: none, invited, friends: [] })
    following.value = ['a', 'b', 'c', 'd', 'e']
    feed.mockResolvedValue({ players: ['a', 'b', 'c', 'd', 'e'].map((n, i) => player(n, 5000 - i * 100)) })
    const w = await mountIt()
    // Follows but no friends: still the Friends tab first.
    expect(tab(w, 'friends').attributes('aria-pressed')).toBe('true')
    await tab(w, 'following').trigger('click')
    expect(w.findAll('.fol-list li')).toHaveLength(3)
    expect(w.find('.fol-toggle').text()).toBe('Show all 5')
    expect(w.text()).not.toContain('Compare players')
  })

  it('points to friend requests that are waiting, and opens the window from it', async () => {
    list.mockResolvedValue({ me, requests: { incoming: [{ id: 1 }, { id: 2 }], outgoing: [] }, invited, friends: [] })
    const w = await mountIt()
    expect(w.find('.dfr-req').text()).toContain('2 friend requests waiting')
    await w.find('.dfr-req').trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
  })

  it('opens the friends window from the three dots', async () => {
    const w = await mountIt()
    const btn = w.find('.dfr-dots')
    expect(btn.attributes('aria-label')).toBe('Manage friends')
    await btn.trigger('click')
    expect(w.find('.modal-stub').exists()).toBe(true)
  })

  it('opens the window straight away from a link in a notice or email (/?friends=1) and tidies the address', async () => {
    route.query = { friends: '1' }
    const w = await mountIt()
    expect(w.find('.modal-stub').exists()).toBe(true)
    expect(replace).toHaveBeenCalledWith({ query: {} })
  })

  it('still shows the people you follow when the friends list cannot be loaded, and offers to try again', async () => {
    list.mockRejectedValue(new Error('down'))
    following.value = ['Stranger']
    feed.mockResolvedValue({ players: [player('Stranger', 10)] })
    const w = await mountIt()
    // Nothing to show under Friends, so it opens on who you follow.
    await tab(w, 'following').trigger('click')
    expect(w.findAll('.fol-who').map((n) => n.text())).toEqual(['Stranger'])
    await tab(w, 'friends').trigger('click')
    expect(w.text()).toContain('Could not load your friends')
  })
})
