// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import CampfireYesterday from '@/components/campfires/CampfireYesterday.vue'
import { winnerText } from '@/utils/campfireRecap'

vi.mock('@/components/PlayerAvatar.vue', () => ({ default: { template: '<i class="pavatar" />' } }))

const keeper = (name, gain) => ({ username: name.toLowerCase(), displayName: name, gain })
const yesterday = { day: '2026-12-03', fires: [{ skill: 'Hitpoints', xp: 31_000_000, count: 200, keeper: keeper('Tfanni', 2_400_000) }, { skill: 'Mining', xp: 9_000_000, count: 90, keeper: keeper('Zed', 900_000) }, { skill: 'Magic', xp: 8_000_000, count: 80, keeper: null }] }
const make = (me = '') => mount(CampfireYesterday, { props: { yesterday, me }, global: { stubs: { RouterLink: RouterLinkStub, CampFire: true } } })

describe('yesterday’s winner', () => {
  it('puts the winner first, lists the next fires and offers the picture', async () => {
    const w = make()
    expect(w.find('h2').text()).toBe('Yesterday’s winner')
    expect(w.find('.cf-win-name').text()).toBe('Tfanni')
    expect(w.findAll('.cf-next li').map((li) => li.text())).toEqual(['2ndMiningZed9M', '3rdMagic8M'])
    await w.find('.cf-win-share').trigger('click')
    expect(w.emitted('share')).toEqual([['Hitpoints']])
  })

  it('tells the winner it was them', () => {
    const w = make('TFANNI')
    expect(w.find('h2').text()).toBe('You won yesterday')
    expect(w.find('.cf-win-share').text()).toBe('Share your win')
  })

  it('words the share by the day, so it still reads right later', () => {
    const base = { day: '2026-12-03', skill: 'Hitpoints', keeper: keeper('Tfanni', 2_400_000) }
    expect(winnerText({ ...base, biggest: true })).toBe('Tfanni kept the Hitpoints fire, the biggest on TickGains on Dec 3, with +2.4M XP.')
    expect(winnerText({ ...base, biggest: false, mine: true })).toBe('I was the Hitpoints Firekeeper on TickGains on Dec 3 with +2.4M XP.')
    expect(winnerText({ ...base, keeper: null })).toBe('The Hitpoints fire on TickGains, Dec 3.')
  })
})
