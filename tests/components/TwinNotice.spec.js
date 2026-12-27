// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'

const route = { name: 'discover', params: {}, query: {} }
const own = ref('')
const track = vi.fn()
// The limit on how many banners show has its own test; here every banner may.
vi.mock('@/composables/noticeLimit', () => ({ isRecent: () => true }))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: own }) }))

// The note remembers what was seen as soon as it loads, so each test starts from a fresh copy of it.
async function open({ name = 'discover', me = '', seen, now = '2026-12-18T12:00:00Z' } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(now))
  vi.resetModules()
  localStorage.clear()
  if (seen) localStorage.setItem('tickgains:twin-notice-seen', seen)
  own.value = me
  Object.assign(route, { name })
  const TwinNotice = (await import('../../src/components/TwinNotice.vue')).default
  const w = mount(TwinNotice, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}

describe('the note about OSRS Twins', () => {
  afterEach(() => {
    vi.useRealTimers()
    track.mockClear()
  })

  it('invites a visitor to find their twin, or the saved player\'s twin', async () => {
    const anyone = await open()
    expect(anyone.text()).toContain('New: OSRS Twins')
    expect(anyone.text()).toContain('Find your twin')
    expect(anyone.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'twin' })
    const known = await open({ me: 'Zezima' })
    expect(known.text()).toContain("Find Zezima's twin")
    expect(known.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'twin', params: { username: 'Zezima' } })
  })

  it('is gone for good once closed or followed', async () => {
    const w = await open()
    await w.find('button[aria-label="Dismiss"]').trigger('click')
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:twin-notice-seen')).toBe('twins-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_close', expect.objectContaining({ notice: 'twins-2026-12', kind: 'twins' }))
    expect((await open({ seen: 'twins-2026-12' })).find('aside').exists()).toBe(false)
    const followed = await open()
    await followed.find('a.whatsnew-go').trigger('click')
    expect(localStorage.getItem('tickgains:twin-notice-seen')).toBe('twins-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_open', expect.objectContaining({ notice: 'twins-2026-12' }))
  })

  it('counts as seen when the visitor opens Twins on their own', async () => {
    const w = await open({ name: 'twin' })
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:twin-notice-seen')).toBe('twins-2026-12')
  })

  it('stays off sign-in, Wrapped and admin pages, and only runs between its start and end dates', async () => {
    for (const name of ['login', 'wrapped', 'adminStats']) expect((await open({ name })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2026-12-10T12:00:00Z' })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2027-01-18T12:00:00Z' })).find('aside').exists()).toBe(false)
  })
})
