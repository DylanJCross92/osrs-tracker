// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { ref } from 'vue'

const route = { name: 'discover', params: {}, query: {} }
const own = ref('')
const track = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: own }) }))

// The note remembers what was seen as soon as it loads, so each test starts from a fresh copy of it.
async function open({ name = 'discover', me = '', seen, now = '2026-12-27T12:00:00Z' } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(now))
  vi.resetModules()
  localStorage.clear()
  if (seen) localStorage.setItem('tickgains:resolutions-notice-seen', seen)
  own.value = me
  Object.assign(route, { name })
  const ResolutionsNotice = (await import('../../src/components/ResolutionsNotice.vue')).default
  const w = mount(ResolutionsNotice, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}

describe('the note about New Year resolutions', () => {
  afterEach(() => {
    vi.useRealTimers()
    track.mockClear()
  })

  it('invites a visitor to plan their year, with the saved player\'s stats when there is one', async () => {
    const anyone = await open()
    expect(anyone.text()).toContain('New: New Year resolutions')
    expect(anyone.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'resolutions' })
    const known = await open({ me: 'Zezima' })
    expect(known.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'resolutions', query: { u: 'Zezima' } })
  })

  it('is gone for good once closed or followed', async () => {
    const w = await open()
    await w.find('button[aria-label="Dismiss"]').trigger('click')
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:resolutions-notice-seen')).toBe('resolutions-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_close', expect.objectContaining({ notice: 'resolutions-2026-12', kind: 'resolutions' }))
    expect((await open({ seen: 'resolutions-2026-12' })).find('aside').exists()).toBe(false)
    const followed = await open()
    await followed.findComponent(RouterLinkStub).trigger('click')
    expect(localStorage.getItem('tickgains:resolutions-notice-seen')).toBe('resolutions-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_open', expect.objectContaining({ notice: 'resolutions-2026-12' }))
  })

  it('counts as seen when they open the resolutions page themselves', async () => {
    await open({ name: 'resolutions' })
    expect(localStorage.getItem('tickgains:resolutions-notice-seen')).toBe('resolutions-2026-12')
  })

  it('stays off sign-in, Wrapped and admin pages, and only runs between its start and end dates', async () => {
    for (const name of ['login', 'wrapped', 'adminStats']) expect((await open({ name })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2026-12-20T12:00:00Z' })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2027-02-01T12:00:00Z' })).find('aside').exists()).toBe(false)
  })
})
