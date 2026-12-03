// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import FirekeeperMark from '@/components/campfires/FirekeeperMark.vue'
import { campfiresApi } from '@/api/campfires'
import { campfireRecap } from '@/utils/campfireRecap'

vi.mock('@/api/campfires', () => ({ campfiresApi: { kept: vi.fn() } }))

const make = () => mount(FirekeeperMark, { props: { username: 'zed' }, global: { stubs: { RouterLink: RouterLinkStub } } })

describe('the Firekeeper mark on a profile', () => {
  it('names the fire kept yesterday, or counts them, and shows nothing otherwise', async () => {
    campfiresApi.kept.mockResolvedValueOnce({ fires: [{ skill: 'Mining', gain: 5000 }] })
    const one = make()
    await flushPromises()
    expect(one.text()).toBe('Mining Firekeeper')
    expect(one.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'campfires', params: { skill: 'mining' } })

    campfiresApi.kept.mockResolvedValueOnce({ fires: [{ skill: 'Mining', gain: 5000 }, { skill: 'Magic', gain: 10 }] })
    const two = make()
    await flushPromises()
    expect(two.text()).toBe('Firekeeper of 2 fires')

    campfiresApi.kept.mockRejectedValueOnce(new Error('down'))
    const none = make()
    await flushPromises()
    expect(none.find('a').exists()).toBe(false)
  })
})

describe('yesterday’s recap', () => {
  it('lists the top fires with their keepers and the link', () => {
    const text = campfireRecap({ fires: [{ skill: 'Strength', xp: 27_500_000, keeper: { displayName: 'Zed', gain: 1_200_000 } }, { skill: 'Mining', xp: 900, keeper: null }] }, 'https://tickgains.com/campfires')
    expect(text.split('\n')).toEqual(['🔥 Yesterday at the TickGains campfires', '1. Strength: 27.5M XP, kept by Zed (+1.2M)', '2. Mining: 900 XP', 'https://tickgains.com/campfires'])
  })
})
