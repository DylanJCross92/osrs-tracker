// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ProfileHistory from '@/components/profile/ProfileHistory.vue'

// A player who gained a Mining level every day for 40 days, so the timeline has 40 days to page through.
const DAY = 86_400_000
const START = Date.UTC(2026, 9, 1, 12)
const snapshots = Array.from({ length: 41 }, (_, i) => ({ capturedAt: new Date(START + i * DAY).toISOString(), skills: { Mining: { level: 10 + i, xp: 1000 * (i + 1) } } }))
const profile = { trackingStartedAt: new Date(START).toISOString(), timeline: [] }

let observers = []
class FakeObserver {
  constructor(callback) {
    this.callback = callback
    this.watched = new Set()
    observers.push(this)
  }
  observe(el) {
    this.watched.add(el)
  }
  unobserve(el) {
    this.watched.delete(el)
  }
  disconnect() {
    this.watched.clear()
  }
}

const mountIt = async () => {
  const w = mount(ProfileHistory, { props: { profile, snapshots }, global: { stubs: { ProfileHighlights: true, PageSkeleton: true } } })
  await flushPromises()
  return w
}
const days = (w) => w.findAll('.history-day').length
// The marker comes into view: the watcher says so.
const reach = async () => {
  const live = observers.filter((o) => o.watched.size)
  live.forEach((o) => o.callback([{ isIntersecting: true }]))
  await flushPromises()
}

describe('the History tab by day', () => {
  beforeEach(() => {
    observers = []
    vi.stubGlobal('IntersectionObserver', FakeObserver)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('starts with the latest days and adds earlier ones as the end comes into view', async () => {
    const w = await mountIt()
    expect(days(w)).toBe(10)
    expect(w.find('.history-more button').exists()).toBe(false)
    await reach()
    expect(days(w)).toBe(25)
    await reach()
    expect(days(w)).toBe(40)
    // Everything is in: the marker and the watcher are gone.
    expect(w.find('.history-more').exists()).toBe(false)
    expect(observers.every((o) => o.watched.size === 0)).toBe(true)
  })

  it('starts again from the top when the filter changes', async () => {
    const w = await mountIt()
    await reach()
    expect(days(w)).toBe(25)
    await w.find('.achievement-filters select').setValue('Mining')
    expect(days(w)).toBe(10)
  })

  it('shows a button instead in a browser that cannot watch for scrolling', async () => {
    vi.unstubAllGlobals()
    vi.stubGlobal('IntersectionObserver', undefined)
    vi.resetModules()
    const Fresh = (await import('@/components/profile/ProfileHistory.vue')).default
    const w = mount(Fresh, { props: { profile, snapshots }, global: { stubs: { ProfileHighlights: true, PageSkeleton: true } } })
    await flushPromises()
    expect(w.find('.history-more button').text()).toContain('Show earlier days')
    await w.find('.history-more button').trigger('click')
    expect(days(w)).toBe(25)
  })
})
