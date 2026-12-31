// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'

const track = vi.fn()
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))

// The line remembers a closed state in memory as well as storage, so each test starts from a fresh copy of it.
async function open(place = 'dashboard', { live = false } = {}) {
  vi.resetModules()
  if (live) vi.doMock('@/data/runelitePlugin', async (orig) => ({ RUNELITE_PLUGIN: { ...(await orig()).RUNELITE_PLUGIN, live: true } }))
  else vi.doUnmock('@/data/runelitePlugin')
  const C = (await import('@/components/RuneliteSoonLine.vue')).default
  const H = (await import('@/components/home/HomeRunelite.vue')).default
  return { line: mount(C, { props: { place }, global: { stubs: { RouterLink: RouterLinkStub } } }), home: mount(H, { global: { stubs: { RouterLink: RouterLinkStub } } }) }
}

describe('the quiet RuneLite lines', () => {
  beforeEach(() => {
    localStorage.clear()
    track.mockClear()
  })

  it('says coming soon on the dashboard and links to the page', async () => {
    const { line } = await open('dashboard')
    expect(line.find('.rsoon-tag').text()).toBe('Coming soon')
    expect(line.text()).toContain('coming')
    expect(line.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'runelitePlugin' })
  })

  it('says what matters on the quest tracker', async () => {
    const { line } = await open('quests')
    expect(line.text()).toContain('Quests and diaries will tick themselves off')
  })

  it('goes away when closed, and stays away', async () => {
    const { line } = await open('dashboard')
    await line.find('.rsoon-x').trigger('click')
    expect(line.find('.rsoon').exists()).toBe(false)
    expect(localStorage.getItem('tickgains-runelite-soon-hidden')).toBe('1')
    expect(track).toHaveBeenCalledWith('runelite_soon_close', { place: 'dashboard' })
    const again = await open('quests')
    expect(again.line.find('.rsoon').exists()).toBe(false)
  })

  it('shows nothing once the plugin is live', async () => {
    const { line, home } = await open('dashboard', { live: true })
    expect(line.find('.rsoon').exists()).toBe(false)
    expect(home.find('.hrl').exists()).toBe(false)
  })

  it('shows the plugin on the welcome page, with the five things it does and a link to the page', async () => {
    const { home } = await open()
    expect(home.find('.hrl-eyebrow').text()).toBe('Coming soon')
    expect(home.findAll('.hrl-list li')).toHaveLength(5)
    expect(home.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'runelitePlugin' })
  })
})
