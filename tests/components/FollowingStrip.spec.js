import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { ref } from 'vue'
import FollowingStrip from '@/components/home/FollowingStrip.vue'
import { resetFriends, useFriends } from '@/composables/useFriends'

const feed = vi.fn()
const activity = vi.fn()
const gz = vi.fn()
const following = ref([])
vi.mock('@/api/follows', () => ({ followsApi: { feed: (...a) => feed(...a), activity: (...a) => activity(...a), gz: (...a) => gz(...a) } }))
vi.mock('@/composables/useFollowing', () => ({ useFollowing: () => ({ following }) }))
const worn = vi.fn(async () => ({ avatars: {}, themes: {} }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatars: (...a) => worn(...a) } }))

const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString()
const player = (name, weekGain, over = {}) => ({ username: name, displayName: name, weekGain, dayGain: 0, overallXp: 1, latest: null, ...over })

const TODAY = '2026-12-10'
const line = (name, over = {}) => ({ username: name, displayName: name, day: TODAY, at: null, text: 'reached 70 Crafting', detail: '', ref: { type: 'skill_level', skill: 'Crafting', value: 70 }, cheers: 0, cheered: false, ...over })

const open = async (players, items = []) => {
  following.value = players.map((p) => p.username)
  feed.mockResolvedValue({ players, events: [] })
  activity.mockResolvedValue({ today: TODAY, items })
  const w = mount(FollowingStrip, { global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return w
}
const names = (w) => w.findAll('.fol-who').map((n) => n.text())

describe('Following list', () => {
  beforeEach(() => {
    feed.mockReset()
    activity.mockReset()
    gz.mockReset()
    sessionStorage.clear()
    localStorage.clear()
  })

  it('leaves friends out: they have their own card on the home page', async () => {
    resetFriends()
    const { data, loading } = useFriends()
    loading.value = false
    data.value = { ...data.value, friends: [{ username: 'Pal', displayName: 'Pal' }] }
    const w = await open([player('pal', 5), player('other', 9)])
    expect(feed).toHaveBeenCalledWith(['other'])
    expect(activity).toHaveBeenCalledWith(['other'])
    w.unmount()
    // Only friends followed: nothing is left for the strip to show.
    const w2 = await open([player('pal', 5)])
    expect(w2.find('.fol-who').exists()).toBe(false)
    w2.unmount()
    resetFriends()
  })

  it("ranks everyone by the week's XP, whoever gained today", async () => {
    const w = await open([player('today', 100_000, { dayGain: 100_000 }), player('week', 2_000_000), player('quiet', 0)])
    expect(names(w)).toEqual(['week', 'today', 'quiet'])
    expect(w.findAll('.fol-gain').map((g) => g.text())).toEqual(['+2M', '+100K', '–'])
    expect(w.find('.fol-toggle').exists()).toBe(false)
    w.unmount()
  })

  it('shows XP gained in green with its plus, in the line and in the detail', async () => {
    const w = await open([player('mo', 5)], [line('mo', { text: 'gained +273.5K XP', detail: 'Mostly Farming, +150.6K' }), line('jake', { text: 'reached 70 Crafting' })])
    expect(w.findAll('.fol-up').map((u) => u.text())).toEqual(['+273.5K XP', '+150.6K'])
    expect(w.findAll('.fol-line')[0].text()).toBe('mo gained +273.5K XP')
    expect(w.findAll('.fol-line')[1].find('.fol-up').exists()).toBe(false)
    w.unmount()
  })

  it('adds a second line only for a milestone of the last couple of days', async () => {
    const w = await open([
      player('fresh', 2, { latest: { title: '70 Crafting', at: daysAgo(0) } }),
      player('stale', 1, { latest: { title: '99 Defence', at: daysAgo(11) } }),
    ])
    expect(w.findAll('.fol-event').map((e) => e.text())).toEqual(['70 Crafting · today'])
    w.unmount()
  })

  it('labels the first day only when it is not from today', async () => {
    const w = await open([player('mo', 5)], [line('jake', { day: '2026-12-09', text: 'reached a goal' }), line('lyr', { day: '2026-12-07' })])
    expect(w.findAll('.fol-day').map((d) => d.text())).toEqual(['Yesterday', 'Monday'])
    w.unmount()
  })

  it('shows the top five until asked for all', async () => {
    const w = await open(Array.from({ length: 8 }, (_, i) => player(`p${i}`, 8 - i)))
    expect(names(w)).toHaveLength(5)
    await w.find('.fol-toggle').trigger('click')
    expect(names(w)).toHaveLength(8)
    expect(w.find('.fol-toggle').text()).toBe('Show fewer')
    w.unmount()
  })

  it('opens on the activity when something happened lately, a day at a time', async () => {
    const w = await open([player('mo', 5)], [line('mo', { detail: 'Also 80 Fishing' }), line('jake', { day: '2026-12-09', text: 'reached a goal' }), line('lyr', { day: '2026-12-07' })])
    expect(w.findAll('.fol-day').map((d) => d.text())).toEqual(['Yesterday', 'Monday'])
    expect(w.findAll('.fol-line')[0].text()).toBe('mo reached 70 Crafting')
    expect(w.find('.fol-sub').text()).toBe('Also 80 Fishing')
    expect(w.find('.fol-gain').exists()).toBe(false)
    // Comparing is offered with the ranking only.
    expect(w.find('.fol-foot').exists()).toBe(false)
    await w.findAll('.fol-tabs button')[1].trigger('click')
    expect(w.find('.fol-more').text()).toContain('Compare players')
    w.unmount()
  })

  it('scrolls through the whole list, with no button for more', async () => {
    const w = await open([player('mo', 5)], Array.from({ length: 12 }, (_, i) => line(`p${i}`)))
    expect(w.findAll('.fol-act')).toHaveLength(12)
    expect(w.find('.fol-toggle').exists()).toBe(false)
    w.unmount()
  })

  it('opens on the ranking when the news is old, with the activity one press away', async () => {
    const w = await open([player('mo', 5)], [line('mo', { day: '2026-12-06' })])
    expect(w.find('.fol-gain').exists()).toBe(true)
    await w.findAll('.fol-tabs button')[0].trigger('click')
    expect(w.findAll('.fol-line')).toHaveLength(1)
    w.unmount()
  })

  it('celebrates once, and shows the new count', async () => {
    gz.mockResolvedValue({ cheers: 3, cheered: true })
    const w = await open([player('mo', 5)], [line('mo', { cheers: 2 })])
    const button = w.find('.fol-gz')
    expect(button.text()).toBe('🎉2')
    await button.trigger('click')
    await flushPromises()
    await button.trigger('click')
    expect(gz).toHaveBeenCalledTimes(1)
    expect(gz).toHaveBeenCalledWith({ username: 'mo', type: 'skill_level', skill: 'Crafting', value: 70 })
    expect(button.text()).toBe('🎉3')
    expect(button.attributes('aria-pressed')).toBe('true')
    w.unmount()
  })

  it('puts the button back if it does not go through', async () => {
    gz.mockRejectedValue(new Error('That is a lot of congratulations, try again later.'))
    const w = await open([player('mo', 5)], [line('mo')])
    await w.find('.fol-gz').trigger('click')
    await flushPromises()
    expect(w.find('.fol-gz').text()).toBe('🎉')
    expect(w.find('.fol-gz').attributes('aria-pressed')).toBe('false')
    expect(w.find('.fol-error').text()).toContain('try again later')
    w.unmount()
  })

  it("shows a player's theme on their picture, in both views", async () => {
    worn.mockResolvedValueOnce({ avatars: {}, themes: { mo: 'skill99:Slayer' } })
    const w = await open([player('Mo', 5), player('plain', 1)], [line('Mo')])
    const themed = () => w.findAll('.tav.is-themed')
    expect(themed()).toHaveLength(1)
    expect(themed()[0].attributes('title')).toBe('Slayer cape theme')
    expect(themed()[0].attributes('style')).toContain('--tav-ring')
    expect(themed()[0].find('img').exists()).toBe(false)
    await w.findAll('.fol-tabs button')[1].trigger('click')
    expect(themed()).toHaveLength(1)
    expect(w.findAll('.tav')).toHaveLength(2)
    w.unmount()
  })
})
