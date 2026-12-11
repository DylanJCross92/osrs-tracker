// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import CampfireFact from '@/components/campfires/CampfireFact.vue'
import DiscoverCampfires from '@/components/discover/DiscoverCampfires.vue'
import { campfiresApi } from '@/api/campfires'

vi.mock('@/api/campfires', () => ({ campfiresApi: { peek: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const fires = [
  { skill: 'Sailing', count: 4 },
  { skill: 'Mining', count: 2 },
  { skill: 'Cooking', count: 1 },
]
const make = async (component, props = {}) => {
  const w = mount(component, { props, global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}
const to = (w) => w.findComponent(RouterLinkStub).props('to')

describe('the ways in to the campfires from other pages', () => {
  beforeEach(() => vi.resetAllMocks())

  it('on the dashboard opens the fire you have put the most on today', async () => {
    campfiresApi.peek.mockResolvedValue({ fires, mine: { Cooking: 100, Mining: 9000 } })
    const w = await make(CampfireFact, { username: 'zed' })
    expect(campfiresApi.peek).toHaveBeenCalledWith('zed')
    expect(w.text()).toContain('Your Mining fire is lit')
    expect(w.text()).toContain('2 players there today')
    expect(to(w)).toEqual({ name: 'campfires', params: { skill: 'mining' } })

    // Alone at a fire, after today's XP changed.
    campfiresApi.peek.mockResolvedValue({ fires, mine: { Cooking: 100 } })
    await w.setProps({ todayXp: 100 })
    await flushPromises()
    expect(w.text()).toContain('Only you there so far')
  })

  it('names the biggest fire when you have not trained today, and never another player’s', async () => {
    campfiresApi.peek.mockResolvedValueOnce({ fires, mine: { Mining: 1 } })
    const w = await make(CampfireFact, { username: 'zed' })
    campfiresApi.peek.mockResolvedValueOnce({ fires, mine: {} })
    await w.setProps({ username: 'amy' })
    expect(w.text()).not.toContain('Your Mining fire')
    await flushPromises()
    expect(w.text()).toContain('Sailing is burning biggest')
    expect(to(w)).toEqual({ name: 'campfires', params: {} })
  })

  it('still links when the fires cannot be read', async () => {
    campfiresApi.peek.mockRejectedValue(new Error('down'))
    const fact = await make(CampfireFact, { username: 'zed' })
    expect(fact.text()).toContain('See what everyone is training')
    const section = await make(DiscoverCampfires)
    expect(section.text()).toContain('Visit campfires')
    expect(to(section)).toEqual({ name: 'campfires' })
  })

  it('on Discover shows today’s fires, each linking to its own, and yesterday’s keepers', async () => {
    campfiresApi.peek.mockResolvedValue({ fires, players: 5, yesterday: { fires: [{ skill: 'Mining', keeper: { username: 'amy', displayName: 'Amy' } }] } })
    const w = await make(DiscoverCampfires)
    expect(w.text()).toContain('Every XP gain contributes to your skill’s fire')
    expect(w.text()).toContain('5 players at today’s fires')
    const links = w.findAllComponents(RouterLinkStub).map((l) => l.props('to'))
    expect(links).toContainEqual({ name: 'campfires', params: { skill: 'sailing' } })
    expect(links).toContainEqual({ name: 'playerDetail', params: { username: 'amy' } })
  })
})
