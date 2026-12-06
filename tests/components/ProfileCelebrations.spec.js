// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const api = vi.hoisted(() => ({ cheer: vi.fn(async () => ({ cheers: 1 })), celebrationSeen: vi.fn(async () => {}) }))
vi.mock('@/api/players', () => ({ playersApi: api }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', () => ({ authReady: () => Promise.resolve(), useAuth: () => ({ loggedIn: ref(true) }) }))
vi.mock('@/components/profile/Level99Modal.vue', () => ({ default: { name: 'Level99Modal', props: ['skills', 'ask'], emits: ['close', 'share'], template: '<div class="l99-stub" :data-ask="ask" />' } }))

import ProfileCelebrations from '@/components/profile/ProfileCelebrations.vue'

const now = () => new Date(Date.now() - 3_600_000).toISOString()
const c = (type, skill, value, extra = {}) => ({ type, skill, value, title: `${value} ${skill}`, occurredAt: now(), cheers: 0, cheered: false, seen: true, ...extra })
const mountIt = (celebrations, props = {}) => mount(ProfileCelebrations, { props: { playerId: 1, name: 'Zezima', celebrations, ...props } })

describe('the milestone banner', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('leads with a Share button for the owner, and a small one for a visitor', async () => {
    const mine = mountIt([c('skill_level', 'Mining', 99)], { mine: true })
    await flushPromises()
    expect(mine.find('.congrats-main').text()).toContain('Share your 99')
    await mine.find('.congrats-main').trigger('click')
    expect(mine.emitted('share')[0][0]).toEqual([expect.objectContaining({ skill: 'Mining', value: 99 })])

    const visitor = mountIt([c('skill_level', 'Mining', 99)])
    await flushPromises()
    expect(visitor.find('.congrats-main').exists()).toBe(false)
    await visitor.find('.congrats-share').trigger('click')
    expect(visitor.emitted('share')).toHaveLength(1)
  })

  it('offers sharing for a 200M, a big total level and 1B total XP too', async () => {
    const w = mountIt([c('skill_xp', 'Mining', 200_000_000, { title: '200M Mining XP' }), c('total_level', '', 2000, { title: '2,000 Overall' }), c('total_xp', '', 1_000_000_000, { title: '1B Total XP' }), c('skill_level', 'Mining', 90)], { mine: true })
    await flushPromises()
    const text = w.text()
    expect(text).toContain('200M Mining XP')
    expect(text).toContain('2,000 total level')
    expect(text).toContain('1B total XP')
    // A 90 is not one of the big ones, so there is nothing to share.
    expect(w.findAll('.congrats-main')).toHaveLength(3)
  })

  it('shares all of a grouped set of 99s at once', async () => {
    const w = mountIt(['Mining', 'Fishing', 'Cooking'].map((s) => c('skill_level', s, 99)), { mine: true })
    await flushPromises()
    await w.find('.congrats-main').trigger('click')
    expect(w.emitted('share')[0][0]).toHaveLength(3)
  })

  it('keeps the owner\'s new 99 on screen until they share or close it, but not a visitor\'s', async () => {
    const fresh = [c('skill_level', 'Mining', 99, { seen: false })]
    const mine = mountIt(fresh, { mine: true })
    await flushPromises()
    expect(mine.find('.l99-stub').attributes('data-ask')).toBe('true')
    const visitor = mountIt([c('skill_level', 'Mining', 99, { seen: false })])
    await flushPromises()
    expect(visitor.find('.l99-stub').attributes('data-ask')).toBe('false')
  })

  it('waits to know whose profile it is before playing', async () => {
    const w = mountIt([c('skill_level', 'Mining', 99, { seen: false })], { mine: true, mineKnown: false })
    await flushPromises()
    expect(w.find('.l99-stub').exists()).toBe(false)
    await w.setProps({ mineKnown: true })
    expect(w.find('.l99-stub').exists()).toBe(true)
  })

  it('offers the owner the share window once for a new 200M, instead of playing a celebration', async () => {
    const w = mountIt([c('skill_xp', 'Mining', 200_000_000, { seen: false, title: '200M Mining XP' })], { mine: true })
    await flushPromises()
    expect(w.find('.l99-stub').exists()).toBe(false)
    expect(w.emitted('share')).toHaveLength(1)
    expect(api.celebrationSeen).toHaveBeenCalledWith(1, { type: 'skill_xp', skill: 'Mining', value: 200_000_000 })
    const visitor = mountIt([c('skill_xp', 'Mining', 200_000_000, { seen: false })])
    await flushPromises()
    expect(visitor.emitted('share')).toBeUndefined()
  })
})
