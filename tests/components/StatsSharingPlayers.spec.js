// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import StatsSharing from '@/components/admin/stats/StatsSharing.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { shares: vi.fn(), shareDrivers: vi.fn() } }))

const p = (player, visits) => ({ player, shares: 1, visits, kinds: [{ kind: 'wrapped', label: 'Wrapped', shares: 1, visits }], methods: { link: 1, image: 0, social: 0 }, sources: [] })
const data = {
  days: 30,
  totals: { shares: 3, link: 3, image: 0, social: 0, visits: 20, siteVisits: 100 },
  byKind: [],
  sources: [],
  daily: [],
  items: [],
  players: [p('Month', 20)],
  signups: { accounts: 9, fromShares: 3, started: 2, claimed: 1, lines: [{ key: 'p:lynx', name: 'lynx', player: 'lynx', label: 'Player', signups: 2, started: 2, claimed: 1, sources: [{ source: 'discord', label: 'Discord', signups: 2 }], shared: [{ kind: 'wrapped', label: 'Wrapped', detail: '', signups: 1, claimed: 1, methods: { link: 3, image: 0, social: 1 } }, { kind: 'record', label: 'Record', detail: 'biggest-day', signups: 1, claimed: 0 }] }, { key: 'k:clan', name: 'Clan invite', player: '', label: 'Clan invite', signups: 1, started: 0, claimed: 0, shared: [{ kind: 'clan', label: 'Clan invite', detail: 'The Skilling Clan', signups: 1, claimed: 0 }] }] },
  playersBy: { today: [p('Todayer', 3)], yesterday: [p('Yester', 6)], week: [p('Weeker', 9), p('Todayer', 3)] },
}
const make = (days = 30) => mount(StatsSharing, { props: { days }, global: { stubs: { RouterLink: RouterLinkStub, StatChart: true, StatBars: true } } })
const names = (w) => w.findAll('[aria-labelledby="st-players"] .sh-name').map((n) => n.text())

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

describe('shares that brought sign-ups', () => {
  beforeEach(() => vi.resetAllMocks())

  it('says how many new accounts came from shared links and lists whose shares did, with the claims', async () => {
    statsApi.shares.mockResolvedValue(data)
    const w = make()
    await flushPromises()
    const section = w.find('[aria-labelledby="st-signups"]')
    expect(section.find('.sh-lead').text()).toBe('9 accounts were made in this time: 3 after opening a shared link, and 1 of those went on to claim a profile (2 started one).')
    const rows = section.findAll('.sh-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('lynx')
    expect(rows[0].text()).toContain('2sign-ups')
    expect(rows[0].text()).toContain('2 started a claim')
    expect(rows[0].text()).toContain('1 claimed a profile')
    expect(rows[0].find('.sh-parts').text()).toContain('Wrapped: 1 sign-up, 1 claimed')
    expect(rows[0].find('.sh-parts').text()).toContain('shared as 3 links, 1 post')
    expect(rows[0].find('.sh-from').text()).toContain('2 Discord')
    expect(rows[0].find('.sh-parts').text()).toContain('Record (biggest-day): 1 sign-up')
    expect(rows[1].text()).toContain('Clan invite (The Skilling Clan): 1 sign-up')
  })

  it('says so when no account can be traced to a shared link', async () => {
    statsApi.shares.mockResolvedValue({ ...data, signups: { accounts: 4, fromShares: 0, started: 0, claimed: 0, lines: [] } })
    const w = make()
    await flushPromises()
    expect(w.find('[aria-labelledby="st-signups"] .sh-lead').text()).toBe('4 accounts were made in this time; none could be traced to a shared link.')
    expect(w.find('[aria-labelledby="st-signups"] .st-empty').exists()).toBe(true)
  })
})
