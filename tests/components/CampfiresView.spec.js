// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import CampfiresView from '@/views/CampfiresView.vue'
import { campfiresApi } from '@/api/campfires'
import { useRivals } from '@/composables/useRivals'

const route = reactive({ params: {}, query: {} })
const router = { replace: vi.fn(async ({ params }) => Object.assign(route.params, params)) }
vi.mock('vue-router', async (actual) => ({ ...(await actual()), useRoute: () => route, useRouter: () => router }))
vi.mock('@/api/campfires', () => ({ campfiresApi: { list: vi.fn(), fire: vi.fn(), warm: vi.fn(), say: vi.fn(), cardUrl: vi.fn(() => ''), shareUrl: vi.fn(() => '') } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const stage = { key: 'campfire', label: 'Campfire', next: { key: 'bonfire' }, toGo: 5_000_000, pct: 40 }
const fires = [
  { skill: 'Strength', xp: 9_000_000, count: 30, stage, warms: 0 },
  { skill: 'Mining', xp: 5_000_000, count: 7, stage, warms: 2 },
]
const camper = (n, gain) => ({ username: `p${n}`, displayName: `Player ${n}`, badge: null, claimed: false, gain, level: 80, startLevel: 79, place: n })
const you = { ...camper(7, 1000), username: 'zed', displayName: 'Zed' }
const phrases = [{ key: 'gains', text: 'Nice gains' }]

let wrapper
const make = async () => {
  wrapper = mount(CampfiresView, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return wrapper
}

describe('the campfires page', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    router.replace.mockImplementation(async ({ params }) => Object.assign(route.params, params))
    route.params = {}
    useRivals().setMe('')
    campfiresApi.list.mockImplementation(async (me) => ({ players: 31, fires, mine: me ? { Mining: 1000 } : {}, phrases }))
    campfiresApi.fire.mockImplementation(async (skill, me) => ({ ...fires.find((f) => f.skill === skill), campers: [1, 2, 3, 4, 5, 6].map((n) => camper(n, 9000 - n)), you: me ? you : null, warmed: false, says: [] }))
  })
  afterEach(() => wrapper?.unmount())

  it('opens the biggest fire for a visitor, with its first five campers', async () => {
    const w = await make()
    expect(w.find('.cf-head').text()).toContain('31 players')
    expect(w.findAll('.cf-pick .cf-rank').map((r) => r.text())).toEqual(['1st', '2nd'])
    expect(w.findAll('.cf-campers .cf-rank').map((r) => r.text())).toEqual(['1st', '2nd', '3rd', '4th', '5th'])
    expect(w.find('.cf-fire h2').text()).toBe('The Strength fire')
    expect(w.findAll('.cf-campers li')).toHaveLength(5)
    expect(w.text()).toContain('Reached level 80 today')
    expect(w.find('.cf-share').exists()).toBe(false)
  })

  it('opens the viewer’s own fire, with their row added and a share button', async () => {
    useRivals().setMe('Zed')
    const w = await make()
    expect(w.find('.cf-fire h2').text()).toBe('The Mining fire')
    const rows = w.findAll('.cf-campers li')
    expect(rows).toHaveLength(6)
    expect(rows[5].classes()).toContain('is-you')
    expect(w.find('.cf-share').exists()).toBe(true)
  })

  it('switches fire, warms hands and says a phrase', async () => {
    campfiresApi.warm.mockResolvedValue({ warms: 3, warmed: true })
    campfiresApi.say.mockResolvedValue({ says: [{ text: 'Nice gains', at: new Date().toISOString(), username: null, who: 'A visitor', mine: true }] })
    const w = await make()
    await w.findAll('.cf-pick')[1].trigger('click')
    await flushPromises()
    expect(w.find('.cf-fire h2').text()).toBe('The Mining fire')
    await w.find('.cf-warm').trigger('click')
    await flushPromises()
    expect(campfiresApi.warm).toHaveBeenCalledWith('Mining', true)
    expect(w.find('.cf-warm').text()).toContain('Hands warmed')
    await w.find('.cf-phrases button').trigger('click')
    await flushPromises()
    expect(campfiresApi.say).toHaveBeenCalledWith('Mining', 'gains')
    expect(w.find('.cf-feed').text()).toContain('Nice gains')
  })

  it('lists only the six biggest fires, and says while XP is being brought up to date', async () => {
    const many = ['Strength', 'Mining', 'Attack', 'Magic', 'Slayer', 'Cooking', 'Hunter', 'Prayer'].map((skill, i) => ({ skill, xp: 800 - i, count: 1, stage, warms: 0 }))
    campfiresApi.list.mockResolvedValue({ players: 8, fires: many, mine: { Prayer: 793 }, phrases, updating: true })
    campfiresApi.fire.mockImplementation(async (skill) => ({ ...many.find((f) => f.skill === skill), campers: [], you: null, warmed: false, says: [] }))
    useRivals().setMe('Zed')
    const w = await make()
    expect(w.findAll('.cf-pick')).toHaveLength(6)
    expect(w.text()).not.toContain('Hunter')
    // Someone whose only fire is a small one still lands on it.
    expect(w.find('.cf-fire h2').text()).toBe('The Prayer fire')
    expect(w.find('.cf-updating').text()).toContain('Updating everyone’s XP')
  })

  it('lands XP that arrives while the page is open, and flares its fire', async () => {
    vi.useFakeTimers()
    try {
      const old = { id: 'a#1', skill: 'Strength', username: 'p1', displayName: 'Player 1', gain: 50 }
      const fresh = { id: 'b#2', skill: 'Mining', username: 'p2', displayName: 'Player 2', gain: 120_000 }
      campfiresApi.list.mockResolvedValueOnce({ players: 31, fires, mine: {}, phrases, landed: [old] })
      // XP for a skill with no fire on show is passed over.
      const unlisted = { id: 'c#3', skill: 'Cooking', username: 'p3', displayName: 'Player 3', gain: 900_000 }
      campfiresApi.list.mockResolvedValue({ players: 31, fires, mine: {}, phrases, landed: [old, fresh, unlisted] })
      const w = await make()
      expect(w.find('.cf-burst').exists()).toBe(false)
      await vi.advanceTimersByTimeAsync(20_000)
      expect(w.find('.cf-said').text()).toBe('Player 2 added +120K Mining')
      expect(w.findAll('.cf-pick')[1].classes()).toContain('is-flaring')
      expect(w.findAll('.cf-burst b').map((b) => b.text())).toEqual(['Player 2 +120K'])
      await vi.advanceTimersByTimeAsync(3500)
      expect(w.find('.cf-burst').exists()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('tells how yesterday ended and marks its Firekeeper', async () => {
    const keeper = { username: 'p1', displayName: 'Player 1', gain: 2_000_000 }
    const yesterday = { day: '2026-12-02', fires: [{ skill: 'Strength', xp: 27_000_000, count: 40, keeper }] }
    campfiresApi.list.mockResolvedValue({ players: 31, fires, mine: {}, phrases, yesterday })
    campfiresApi.fire.mockResolvedValue({ ...fires[0], campers: [camper(1, 10), camper(2, 5)], you: null, keeper, warmed: false, says: [] })
    const w = await make()
    expect(w.find('.cf-yday').text()).toContain('burned biggest, kept by')
    expect(w.find('.cf-keeper').text()).toContain('Yesterday’s Firekeeper')
    expect(w.findAll('.cf-kept')).toHaveLength(1)
  })

  it('shows how far the fire is towards each size, and what share each camper put on it', async () => {
    const stages = [{ key: 'ember', from: 0 }, { key: 'campfire', from: 2_000_000 }, { key: 'bonfire', from: 10_000_000 }]
    campfiresApi.list.mockResolvedValue({ players: 31, fires, mine: {}, phrases, stages })
    campfiresApi.fire.mockResolvedValue({ ...fires[0], campers: [camper(1, 6_750_000), camper(2, 1000)], you: null, warmed: false, says: [] })
    const w = await make()
    expect(w.findAll('.cf-stop b').map((b) => b.text())).toEqual(['Ember', 'Campfire', 'Bonfire'])
    expect(w.findAll('.cf-stop small').map((b) => b.text())).toEqual(['2M', '10M'])
    // A campfire 40% of the way to a bonfire: past the middle mark, and 40% of the second stretch.
    expect(w.find('.cf-bar i').attributes('style')).toContain('width: 70%')
    expect(w.findAll('.cf-stop.is-lit')).toHaveLength(2)
    expect(w.findAll('.cf-gain small').map((b) => b.text())).toEqual(['75% of the fire', 'under 1% of the fire'])
  })

  it('flares the fire for a moment when you warm your hands, and not when you take it back', async () => {
    vi.useFakeTimers()
    try {
      campfiresApi.warm.mockImplementation(async (skill, on) => ({ warms: on ? 1 : 0, warmed: on }))
      const w = await make()
      await w.find('.cf-warm').trigger('click')
      await flushPromises()
      expect(w.find('.cf-warm .cf-burst').exists()).toBe(true)
      expect(w.find('.cf-emblem').classes()).toContain('is-flaring')
      expect(w.findAll('.cf-pick')[0].classes()).toContain('is-flaring')
      // Sparks only: nobody's XP rises out of it.
      expect(w.find('.cf-burst b').exists()).toBe(false)
      await vi.advanceTimersByTimeAsync(2700)
      expect(w.find('.cf-burst').exists()).toBe(false)
      await w.find('.cf-warm').trigger('click')
      await flushPromises()
      expect(campfiresApi.warm).toHaveBeenLastCalledWith('Strength', false)
      expect(w.find('.cf-burst').exists()).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('says so before the first XP of the day', async () => {
    campfiresApi.list.mockResolvedValue({ players: 0, fires: [], mine: {}, phrases })
    const w = await make()
    expect(w.text()).toContain('No fires yet today.')
  })
})
