import { mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import NotFoundView from '@/views/NotFoundView.vue'

const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

let now = 0
const open = () => mount(NotFoundView, { global: { stubs: { RouterLink: RouterLinkStub, NavSearch: { template: '<div class="nav-search-stub" />' } } } })

beforeEach(() => {
  vi.useFakeTimers()
  now = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  localStorage.clear()
  push.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('the 404 page', () => {
  it('says the page is missing and offers a player search and the main pages', () => {
    const w = open()
    expect(w.find('h1').text()).toBe('This page wandered off')
    expect(w.find('.nav-search-stub').exists()).toBe(true)
    expect(w.findAllComponents(RouterLinkStub).map((a) => a.props('to'))).toContain('/planner')
    w.unmount()
  })

  it('counts a tap on the tick as a streak, keeps the best, and a miss ends the streak', async () => {
    const w = open()
    // The tick lands at 1000. A tap 50 ms later is perfect (worth 2); one 300 ms later misses.
    now = 1050
    await w.find('.nf-tap').trigger('click')
    expect(w.find('.nf-score b').classes()).toContain('is-perfect')
    expect(w.find('.nf-streak').text()).toBe('Streak 2 · Best 2')
    expect(localStorage.getItem('tg-404-best')).toBe('2')
    now = 1300
    await w.find('.nf-tap').trigger('click')
    expect(w.find('.nf-score b').classes()).toContain('is-miss')
    expect(w.find('.nf-streak').text()).toBe('Streak 0 · Best 2')
    w.unmount()
  })

  it('pulses again every game tick', async () => {
    const w = open()
    const first = w.find('.nf-ring').element
    now = 1600
    vi.advanceTimersByTime(600)
    await w.vm.$nextTick()
    expect(w.find('.nf-ring').element).not.toBe(first)
    w.unmount()
  })

  it('Surprise me goes to one of the site pages', async () => {
    const w = open()
    await w.find('.nf-surprise').trigger('click')
    expect(push).toHaveBeenCalledOnce()
    expect(push.mock.calls[0][0]).toMatch(/^\//)
    w.unmount()
  })
})
