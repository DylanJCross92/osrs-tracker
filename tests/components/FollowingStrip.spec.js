import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import FollowingStrip from '@/components/home/FollowingStrip.vue'

const feed = vi.fn()
const following = ref([])
vi.mock('@/api/follows', () => ({ followsApi: { feed: (...a) => feed(...a) } }))
vi.mock('@/composables/useFollowing', () => ({ useFollowing: () => ({ following }) }))

const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString()
const player = (name, weekGain, over = {}) => ({ username: name, displayName: name, weekGain, dayGain: 0, overallXp: 1, latest: null, ...over })

const open = async (players) => {
  following.value = players.map((p) => p.username)
  feed.mockResolvedValue({ players, events: [] })
  const w = mount(FollowingStrip, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return w
}
const names = (w) => w.findAll('.fol-who').map((n) => n.text())

describe('Following list', () => {
  beforeEach(() => {
    feed.mockReset()
    sessionStorage.clear()
    localStorage.clear()
  })

  it("ranks everyone by the week's XP, whoever gained today", async () => {
    const w = await open([player('today', 100_000, { dayGain: 100_000 }), player('week', 2_000_000), player('quiet', 0)])
    expect(names(w)).toEqual(['week', 'today', 'quiet'])
    expect(w.findAll('.fol-gain').map((g) => g.text())).toEqual(['+2M', '+100K', '–'])
    expect(w.find('.fol-toggle').exists()).toBe(false)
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

  it('shows the top five until asked for all', async () => {
    const w = await open(Array.from({ length: 8 }, (_, i) => player(`p${i}`, 8 - i)))
    expect(names(w)).toHaveLength(5)
    await w.find('.fol-toggle').trigger('click')
    expect(names(w)).toHaveLength(8)
    expect(w.find('.fol-toggle').text()).toBe('Show fewer')
    w.unmount()
  })
})
