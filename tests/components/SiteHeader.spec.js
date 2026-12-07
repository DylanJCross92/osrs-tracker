// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { MENUS, sectionOf } from '../../src/components/nav/navMenus'
import { clansFact, discoverFact, marketFact, planFact, timeUntil } from '../../src/utils/navFacts'
import { nextLevelLine } from '../../src/utils/xpLine'
import { xpAtLevel } from '../../src/utils/xpLevels'

const route = { name: 'planner', fullPath: '/planner', params: {}, query: {} }
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', async () => {
  const { ref } = await import('vue')
  return { useAuth: () => ({ profiles: ref([]), selectedProfile: ref(null), profilesReady: ref(true) }) }
})
vi.mock('@/api/campfires', () => ({ campfiresApi: { peek: vi.fn(async () => ({ players: 3, fires: [{ skill: 'Mining' }], mine: {} })) } }))
vi.mock('@/api/clans', () => ({ clansApi: { weekly: vi.fn(async () => ({ weekly: null })) } }))

describe('sections', () => {
  it('lights the tab a page belongs to', () => {
    expect(sectionOf('players')).toBe('home')
    expect(sectionOf('campfires')).toBe('discover')
    expect(sectionOf('competition')).toBe('clans')
    expect(sectionOf('plannerSkill')).toBe('plan')
    expect(sectionOf('xpTable')).toBe('plan')
    expect(sectionOf('item')).toBe('market')
    expect(sectionOf('privacy')).toBe('')
  })
})

describe('the XP line', () => {
  const skills = { Mining: { xp: xpAtLevel(85) + (xpAtLevel(86) - xpAtLevel(85)) * 0.105 }, Cooking: { xp: xpAtLevel(50) + (xpAtLevel(51) - xpAtLevel(50)) * 0.9 }, Magic: { xp: 20_000_000 }, Sailing: { xp: 0 } }
  it('follows the skill trained today', () => {
    expect(nextLevelLine(skills, { Mining: 5000 })).toMatchObject({ skill: 'Mining', next: 86, pct: 10 })
  })
  it('otherwise shows the closest level, leaving out 99s and untrained skills', () => {
    expect(nextLevelLine(skills)).toMatchObject({ skill: 'Cooking', next: 51 })
    expect(nextLevelLine({ Magic: { xp: 20_000_000 } })).toBeNull()
    expect(nextLevelLine(undefined)).toBeNull()
  })
})

describe('dropdown notes', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  it('says what is burning', () => {
    expect(discoverFact({ players: 1, fires: [{ skill: 'Sailing' }] })).toMatchObject({ big: '1 player', link: { to: { name: 'campfires', params: { skill: 'sailing' } } } })
    expect(discoverFact({ players: 0, fires: [] }).big).toBe('All quiet')
    expect(discoverFact(null)).toBeNull()
  })
  it('says how the weekly race stands for the viewer', () => {
    const weekly = { current: { id: 7, status: 'running', endsAt: '2026-12-06T13:00:00Z' }, members: ['lynx', 'bo'], top: [{ rank: 1, username: 'Bo', displayName: 'Bo', gain: 1_500_000 }, { rank: 2, username: 'Lynx', displayName: 'Lynx', gain: 900 }] }
    expect(clansFact(weekly, 'lynx', now)).toMatchObject({ big: '3 days left', short: 'Race: 3 days left', text: 'You are 2nd with +900 XP.' })
    expect(clansFact(weekly, '', now).text).toBe('Bo leads with +1.5M XP.')
    expect(clansFact({ current: null }, '', now)).toBeNull()
    expect(timeUntil('2026-12-03T11:00:00Z', now)).toBe('')
    expect(timeUntil('2026-12-03T17:30:00Z', now)).toBe('5 hours')
  })
  it('covers the planner and the watch list', () => {
    expect(planFact(null).big).toBe('Who are you?')
    expect(planFact({ next: 86, skill: 'Mining', toGo: 42150, displayName: 'Lynx', username: 'lynx' }).text).toBe('42,150 XP to go for Lynx.')
    expect(marketFact(0)).toMatchObject({ big: 'Nothing yet', short: 'Start a watch list' })
    expect(marketFact(2, [{ change1: 7 }, { change1: -1 }])).toMatchObject({ big: '2 items', text: '1 moved 5% or more today.' })
    expect(marketFact(2, [])).toBeNull()
  })
})

describe('SiteHeader', () => {
  let w
  async function open() {
    setActivePinia(createPinia())
    const SiteHeader = (await import('../../src/components/nav/SiteHeader.vue')).default
    w = mount(SiteHeader, { attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub, NavSearch: true, AccountMenu: true } } })
    return w
  }
  const arrow = (id) => w.find(`[data-menu="${id}"]`)
  const item = (id) => w.find(`[data-item="${id}"]`)
  const point = async (el, type, pointerType, clientX = 0) => {
    const e = new Event(type)
    Object.defineProperties(e, { pointerType: { value: pointerType }, clientX: { value: clientX }, clientY: { value: 0 } })
    el.element.dispatchEvent(e)
    await flushPromises()
  }
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    w?.unmount()
    vi.useRealTimers()
  })

  it('keeps each tab a link straight to its page, with the dropdown on the arrow', async () => {
    await open()
    const tabs = w.findAllComponents(RouterLinkStub).filter((l) => l.classes().includes('app-nav-link'))
    expect(tabs.map((l) => [l.text(), l.props('to').name])).toEqual([['Home', 'players'], ['Discover', 'discover'], ['Clans', 'clans'], ['Planner', 'planner'], ['GE Prices', 'items']])
    expect(tabs[3].classes()).toContain('is-active')
    expect(w.find('.nv-panel').exists()).toBe(false)
    await arrow('discover').trigger('click')
    await flushPromises()
    expect(arrow('discover').attributes('aria-expanded')).toBe('true')
    expect(w.findAll('.nv-page')).toHaveLength(MENUS[0].pages.length)
    expect(w.find('.nv-now').text()).toContain('3 players')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('.nv-panel').exists()).toBe(false)
    expect(document.activeElement).toBe(arrow('discover').element)
  })

  const wait = async (ms) => {
    vi.advanceTimersByTime(ms)
    await w.vm.$nextTick()
  }
  const shown = () => w.find('.nv-panel h2').exists() && w.find('.nv-panel h2').text()

  it('drops down once a mouse rests on a tab and goes when it leaves, but not for a finger', async () => {
    await open()
    vi.useFakeTimers()
    await point(item('clans'), 'pointerenter', 'touch')
    await wait(1000)
    expect(shown()).toBe(false)
    await point(item('clans'), 'pointerenter', 'mouse')
    await wait(250)
    expect(shown()).toBe(false)
    await wait(150)
    expect(shown()).toBe('Clans')
    await point(item('clans'), 'pointerleave', 'mouse')
    await wait(400)
    expect(shown()).toBe(false)
  })

  it('opens nothing for a mouse that is only passing, or one that has just clicked', async () => {
    await open()
    vi.useFakeTimers()
    await point(item('clans'), 'pointerenter', 'mouse', 0)
    for (const x of [20, 40, 60, 80]) {
      await wait(200)
      await point(item('clans'), 'pointermove', 'mouse', x)
    }
    expect(shown()).toBe(false)
    await point(item('clans'), 'pointerleave', 'mouse')
    await wait(1000)
    expect(shown()).toBe(false)
    await point(item('plan'), 'pointerenter', 'mouse')
    await item('plan').find('.app-nav-link').trigger('click')
    await point(item('plan'), 'pointermove', 'mouse', 50)
    await wait(1000)
    expect(shown()).toBe(false)
  })

  it('moves to the next tab only once the mouse settles there', async () => {
    await open()
    vi.useFakeTimers()
    await point(item('discover'), 'pointerenter', 'mouse')
    await wait(400)
    await point(item('discover'), 'pointerleave', 'mouse')
    await point(item('clans'), 'pointerenter', 'mouse')
    await wait(100)
    expect(shown()).toBe('Discover')
    await wait(150)
    expect(shown()).toBe('Clans')
  })

  it('stays open after the arrow, wherever the mouse goes, until pressed again', async () => {
    await open()
    vi.useFakeTimers()
    await arrow('market').trigger('click')
    await point(item('market'), 'pointerleave', 'mouse')
    vi.advanceTimersByTime(1000)
    await w.vm.$nextTick()
    expect(w.find('.nv-panel').exists()).toBe(true)
    await arrow('market').trigger('click')
    expect(w.find('.nv-panel').exists()).toBe(false)
  })
})
