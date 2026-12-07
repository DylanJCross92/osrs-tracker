// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import StatsSharing from '@/components/admin/stats/StatsSharing.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { shares: vi.fn() } }))

const p = (player, visits) => ({ player, shares: 1, visits, kinds: [{ kind: 'wrapped', label: 'Wrapped', shares: 1, visits }], methods: { link: 1, image: 0, social: 0 }, sources: [] })
const data = {
  days: 30,
  totals: { shares: 3, link: 3, image: 0, social: 0, visits: 20, siteVisits: 100 },
  byKind: [],
  sources: [],
  daily: [],
  items: [],
  players: [p('Month', 20)],
  playersBy: { today: [p('Todayer', 3)], yesterday: [p('Yester', 6)], week: [p('Weeker', 9), p('Todayer', 3)] },
}
const make = (days = 30) => mount(StatsSharing, { props: { days }, global: { stubs: { RouterLink: RouterLinkStub, StatChart: true, StatBars: true } } })
const names = (w) => w.findAll('.sh-name').map((n) => n.text())

describe('players whose links are shared, by period', () => {
  beforeEach(() => vi.resetAllMocks())

  it('starts on the whole range and switches to today, yesterday and the last 7 days', async () => {
    statsApi.shares.mockResolvedValue(data)
    const w = make()
    await flushPromises()
    const buttons = () => w.findAll('[aria-label="Period"] button')
    expect(buttons().map((b) => b.text())).toEqual(['Today', 'Yesterday', 'Last 7 days', 'Last 30 days'])
    expect(names(w)).toEqual(['Month'])
    await buttons()[0].trigger('click')
    expect(names(w)).toEqual(['Todayer'])
    await buttons()[1].trigger('click')
    expect(names(w)).toEqual(['Yester'])
    await buttons()[2].trigger('click')
    expect(names(w)).toEqual(['Weeker', 'Todayer'])
  })

  it('drops the range button when the range is only a week, since it is the same list', async () => {
    statsApi.shares.mockResolvedValue({ ...data, days: 7 })
    const w = make(7)
    await flushPromises()
    expect(w.findAll('[aria-label="Period"] button').map((b) => b.text())).toEqual(['Today', 'Yesterday', 'Last 7 days'])
    expect(names(w)).toEqual(['Weeker', 'Todayer'])
  })
})
