import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'

const route = { name: 'discover', params: {}, query: {} }
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', async () => {
  const { ref } = await import('vue')
  return { useAuth: () => ({ profiles: ref([]) }) }
})

// The note remembers what was seen as soon as it loads, so each test starts from a fresh copy of it.
async function open({ name = 'discover', me, seen, now = '2026-12-04T12:00:00Z' } = {}) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(now))
  vi.resetModules()
  localStorage.clear()
  if (me) localStorage.setItem('tickgains:me', JSON.stringify(me))
  if (seen) localStorage.setItem('tickgains:notice-seen', seen)
  Object.assign(route, { name, params: name === 'playerDetail' ? { username: 'Lynx' } : {}, query: {} })
  const FeatureNotice = (await import('../../src/components/FeatureNotice.vue')).default
  return mount(FeatureNotice, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

describe('FeatureNotice', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is gone for good once closed', async () => {
    const w = await open()
    expect(w.text()).toContain('Bosses, clues and minigames')
    await w.find('button[aria-label="Dismiss"]').trigger('click')
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:notice-seen')).toBe('bosses-2026-12')
    expect((await open({ seen: 'bosses-2026-12' })).find('aside').exists()).toBe(false)
  })

  it("links to the visitor's own profile, or the one being looked at, and says where to look otherwise", async () => {
    expect((await open({ me: 'Zezima' })).findComponent(RouterLinkStub).props('to')).toEqual({ name: 'playerDetail', params: { username: 'Zezima' }, query: { tab: 'bosses' } })
    expect((await open({ name: 'playerDetail', me: 'Zezima' })).findComponent(RouterLinkStub).props('to').params).toEqual({ username: 'Lynx' })
    const none = await open()
    expect(none.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(none.text()).toContain('Open any player')
  })

  it('stays off sign-in, Wrapped and admin pages, and stops after its end date', async () => {
    for (const name of ['login', 'wrapped', 'adminStats']) expect((await open({ name })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2026-12-19T12:00:00Z' })).find('aside').exists()).toBe(false)
  })
})
