import { describe, expect, it } from 'vitest'
import { RouterLinkStub, mount } from '@vue/test-utils'
import HomeClans from '@/components/home/HomeClans.vue'
import HomeDiscord from '@/components/home/HomeDiscord.vue'
import { DISCORD_BOT_URL } from '@/config'

const stubs = { RouterLink: RouterLinkStub }

describe('Home: clans and competitions', () => {
  it('says what clans can do and links to starting one and to the bingo maker', () => {
    const w = mount(HomeClans, { global: { stubs } })
    expect(w.find('h2').text()).toBe('Race your clan. Run a bingo.')
    expect(w.findAll('.hwc-list li')).toHaveLength(5)
    expect(w.findAllComponents(RouterLinkStub).filter((l) => l.classes().includes('btn')).map((l) => l.props('to'))).toEqual([{ name: 'clans' }, { name: 'osrsBingo' }])
  })

  it('draws a 5x5 example board with a free centre and two teams', () => {
    const w = mount(HomeClans, { global: { stubs } })
    const tiles = w.findAll('.hwc-tile')
    expect(tiles).toHaveLength(25)
    expect(tiles[12].classes()).toContain('free')
    expect(w.findAll('.hwc-tile.done').length).toBe(13)
    expect(w.find('.hwc-board').attributes('aria-label')).toContain('7 tiles for the Gold team and 6 for the Blue team')
  })

  it('mentions a running competition when there is one, and nothing when there is not', () => {
    expect(mount(HomeClans, { global: { stubs } }).find('.hwc-live').exists()).toBe(false)
    const w = mount(HomeClans, {
      props: { competitions: [{ id: 4, title: 'Mining race', status: 'running', entrants: 1, clan: { name: 'Iron Crew' } }] },
      global: { stubs },
    })
    expect(w.find('.hwc-live').text()).toContain('Mining race')
    expect(w.find('.hwc-live').text()).toContain('Iron Crew · 1 player')
    expect(w.findAllComponents(RouterLinkStub).find((l) => l.classes().includes('hwc-live')).props('to')).toEqual({ name: 'competition', params: { id: 4 } })
  })
})

describe('Home: the Discord bot', () => {
  it('lists the commands and links to adding the bot', () => {
    const w = mount(HomeDiscord, { global: { stubs } })
    expect(w.findAll('.hwd-cmds code').map((c) => c.text())).toContain('/clan')
    expect(w.find('a.btn').attributes('href')).toBe(DISCORD_BOT_URL)
  })

  it('shows an example reply with its XP in green with a plus', () => {
    const w = mount(HomeDiscord, { global: { stubs } })
    expect(w.find('.hwd-big').text()).toBe('+1.24M XP')
    expect(w.findAll('.hwd-rows .stat-gain').every((g) => g.text().startsWith('+'))).toBe(true)
  })
})
