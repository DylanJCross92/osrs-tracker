import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { ApiError } from '@/api/client'
import WrappedView from '@/views/WrappedView.vue'

const getWrapped = vi.fn()
const track = vi.fn()
const me = ref(null)
vi.mock('@/composables/useWornThemes', () => ({ useWornThemes: () => ({ theme: () => null }) }))
vi.mock('@/api/cards', () => ({ cardsApi: { getWrapped: (...a) => getWrapped(...a), wrappedImageUrl: (name, slide) => `/card/${name}/${slide}.png` } }))
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player: me }) }))
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { username: 'zezima' }, query: { year: '2026' } }), useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))

const story = (over = {}) => ({
  username: 'zezima', displayName: 'Zezima', year: 2026, slides: ['summary', 'persona'], persona: { title: 'The Grinder', line: 'Trained almost every day.' },
  totalXp: 1000, daily: true, activeDays: 3, levelsGained: 2, skills: [], months: [], ninetyNines: [], fullYear: true, from: '2026-01-01', maxed: false, ...over,
})
const open = async () => {
  const w = mount(WrappedView, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return w
}
const toEnd = async (w) => {
  await w.find('.wr-card-now').trigger('click')
  await flushPromises()
}
const links = (w) => w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))

describe('Wrapped: load failures and the last slide', () => {
  beforeEach(() => {
    getWrapped.mockReset()
    track.mockReset()
    me.value = null
  })

  it('says it could not load, and tries again, when the request fails', async () => {
    getWrapped.mockRejectedValueOnce(new ApiError('boom', 500)).mockResolvedValue(story())
    const w = await open()
    expect(w.text()).toContain("couldn't load")
    expect(w.text()).not.toContain('Not enough')
    await w.find('.wr-retry').trigger('click')
    await flushPromises()
    expect(w.find('.wr-start').exists()).toBe(true)
  })

  it('treats a dropped connection as a failure too', async () => {
    getWrapped.mockRejectedValue(new TypeError('Failed to fetch'))
    expect((await open()).text()).toContain("couldn't load")
  })

  it('keeps the "not enough yet" message for a year with nothing to show', async () => {
    getWrapped.mockRejectedValue(new ApiError('Not enough', 404))
    const w = await open()
    expect(w.text()).toContain('Not enough of 2026')
    expect(w.find('.wr-retry').exists()).toBe(false)
  })

  it("offers your own Wrapped at the end of someone else's", async () => {
    getWrapped.mockResolvedValue(story())
    const w = await open()
    await toEnd(w)
    expect(links(w)).toContainEqual({ name: 'wrappedLanding' })
    expect(w.text()).toContain('Share this year card')
    expect(w.text()).not.toContain('View my profile')
  })

  it("offers a challenge at the end of anyone's: to beat theirs, or to send your own", async () => {
    getWrapped.mockResolvedValue(story())
    let w = await open()
    await toEnd(w)
    expect(links(w)).toContainEqual({ name: 'wrappedVersus', params: { a: 'zezima' }, query: { year: 2026 } })
    expect(w.text()).toContain('Think you can beat this?')
    me.value = { username: 'Zezima' }
    w = await open()
    await toEnd(w)
    expect(w.text()).toContain('Challenge a friend')
    expect(w.text()).not.toContain('Think you can beat this?')
  })

  it('points at the profile and planner at the end of your own', async () => {
    me.value = { username: 'Zezima' }
    getWrapped.mockResolvedValue(story())
    const w = await open()
    await toEnd(w)
    expect(links(w)).toContainEqual({ name: 'playerDetail', params: { username: 'zezima' } })
    expect(links(w)).toContainEqual({ name: 'planner' })
    expect(w.text()).not.toContain('See your own Wrapped')
  })

  it('does not offer a next 99 to a maxed player', async () => {
    me.value = { username: 'Zezima' }
    getWrapped.mockResolvedValue(story({ maxed: true }))
    const w = await open()
    await toEnd(w)
    expect(w.text()).not.toContain('Plan your next 99')
  })

  it('ends on the year card, the same picture that gets shared', async () => {
    getWrapped.mockResolvedValue(story())
    const w = await open()
    await toEnd(w)
    expect(w.find('.wr-yearcard img').attributes('src')).toBe('/card/zezima/summary.png')
  })

  it('counts a finished story once', async () => {
    getWrapped.mockResolvedValue(story())
    const w = await open()
    const finished = () => track.mock.calls.filter(([name]) => name === 'wrapped_complete')
    expect(finished()).toHaveLength(0)
    await toEnd(w)
    await w.find('[aria-label="Go to slide 1 of 3"]').trigger('click')
    await flushPromises()
    await toEnd(w)
    expect(finished()).toHaveLength(1)
  })
})
