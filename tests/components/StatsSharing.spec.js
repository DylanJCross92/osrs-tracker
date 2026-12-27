// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import StatsSharing from '@/components/admin/stats/StatsSharing.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { shares: vi.fn(), shareDrivers: vi.fn() } }))

const kindRow = (kind, label, over = {}) => ({ kind, label, shares: 4, methods: { link: 3, image: 1, social: 0 }, sharers: 2, visitors: 6, fresh: 4, signups: 1, claimed: 0, cameBack: { n: 1, of: 4 }, pages: 4, ms: 60000, sharedOn: 0, sharerDays: 2, ...over })
const drivers = {
  days: 30,
  totals: { sharers: 5, shares: 12, visitors: 20, fresh: 14, signups: 3, claimed: 1 },
  kinds: [kindRow('wrapped', 'Wrapped', { fresh: 9, visitors: 12, signups: 2, sharers: 3, shares: 8, methods: { link: 6, image: 2, social: 0 } }), kindRow('record', 'Record', { fresh: 5, visitors: 8, signups: 1, sharers: 4, shares: 4 })],
  all: { fresh: 14, signups: 3, claimed: 1, sharedOn: 2, cameBack: { n: 4, of: 12 }, pages: 4.5, ms: 90000 },
  others: { fresh: 30, signups: 1, claimed: 0, sharedOn: 0, cameBack: { n: 3, of: 25 }, pages: 2, ms: 30000 },
  daily: [{ day: '2026-12-24', sharers: 2, visitors: 5, fresh: 4 }, { day: '2026-12-25', sharers: 3, visitors: 15, fresh: 10 }],
}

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
const names = (w) => w.findAll('#st-players .sh-name').map((n) => n.text())
// The players list sits behind the "Players" button of the Most opened section.
const openPlayers = async (w) => {
  await w.findAll('[aria-label="Show"] button')[1].trigger('click')
}

describe('players whose links are shared, by period', () => {
  beforeEach(() => vi.resetAllMocks())

  it('starts on the whole range and switches to today, yesterday and the last 7 days', async () => {
    statsApi.shares.mockResolvedValue(data)
    statsApi.shareDrivers.mockResolvedValue(drivers)
    const w = make()
    await flushPromises()
    await openPlayers(w)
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
    statsApi.shareDrivers.mockResolvedValue({ ...drivers, days: 7 })
    const w = make(7)
    await flushPromises()
    await openPlayers(w)
    expect(w.findAll('[aria-label="Period"] button').map((b) => b.text())).toEqual(['Today', 'Yesterday', 'Last 7 days'])
    expect(names(w)).toEqual(['Weeker', 'Todayer'])
  })
})

describe('shares that brought sign-ups', () => {
  beforeEach(() => vi.resetAllMocks())

  it('says how many new accounts came from shared links and lists whose shares did, with the claims', async () => {
    statsApi.shares.mockResolvedValue(data)
    statsApi.shareDrivers.mockResolvedValue(drivers)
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
    statsApi.shareDrivers.mockResolvedValue(drivers)
    const w = make()
    await flushPromises()
    expect(w.find('[aria-labelledby="st-signups"] .sh-lead').text()).toBe('4 accounts were made in this time; none could be traced to a shared link.')
    expect(w.find('[aria-labelledby="st-signups"] .st-empty').exists()).toBe(true)
  })
})

describe('the sharing page, around people', () => {
  beforeEach(() => vi.resetAllMocks())

  async function open(over = {}, days = 30) {
    statsApi.shares.mockResolvedValue({ ...data, ...(over.shares || {}) })
    statsApi.shareDrivers.mockResolvedValue({ ...drivers, ...(over.drivers || {}) })
    const w = make(days)
    await flushPromises()
    return w
  }

  it('leads with how many people shared, how many opened a shared link, how many were new and how many signed up', async () => {
    const w = await open()
    const top = w.find('[aria-labelledby="shp-flow"]')
    expect(top.find('.shp-headline').text()).toBe('In the last 30 days, 5 people shared a link and 20 people opened one, 14 of them new to the site.')
    expect(top.findAll('.st-tile-num').map((n) => n.text())).toEqual(['5', '20', '3', '1'])
    expect(top.text()).toContain('12 shares')
    expect(top.text()).toContain('14 new')
    expect(top.text()).toContain('6 already knew the site')
    expect(top.text()).toContain('21% of the new ones')
    expect(top.text()).toContain('Each person sharing brought about 2.8 new visitors.')
    expect(top.text()).toContain('Shared links were 20% of all visits (20 of 100).')
  })

  it('says so plainly when nobody has shared and nothing was opened', async () => {
    const w = await open({ drivers: { totals: { sharers: 0, shares: 0, visitors: 0, fresh: 0, signups: 0, claimed: 0 }, kinds: [], all: { fresh: 0, signups: 0, claimed: 0, sharedOn: 0, cameBack: { n: 0, of: 0 }, pages: 0, ms: 0 }, others: { fresh: 0, signups: 0, claimed: 0, sharedOn: 0, cameBack: { n: 0, of: 0 }, pages: 0, ms: 0 }, daily: [] } })
    expect(w.find('.shp-headline').text()).toBe('In the last 30 days, nobody has shared a link and no shared link has been opened.')
    expect(w.find('[aria-labelledby="shp-types"] .st-empty').exists()).toBe(true)
    expect(w.find('[aria-labelledby="shp-compare"]').exists()).toBe(false)
  })

  it('lists each type of link with its people, shares and new visitors, and ranks by what is picked', async () => {
    const w = await open()
    const rows = () => w.findAll('[aria-labelledby="shp-types"] tbody tr')
    expect(rows().map((r) => r.find('th').text().split('shared as')[0].trim())).toEqual(['Wrapped', 'Record'])
    expect(rows()[0].text()).toContain('shared as 6 links, 2 images')
    expect(rows()[0].findAll('td').map((c) => c.text())).toEqual(['3', '8', '12', '9', '2(22%)'])
    // Record has more people sharing than Wrapped's 3, so ranking by people sharing puts it first.
    await w.findAll('[aria-label="Rank by"] button').find((b) => b.text() === 'People sharing').trigger('click')
    expect(rows()[0].find('th').text()).toContain('Record')
  })

  it('draws people sharing and people arriving by day', async () => {
    const w = await open()
    const chart = w.findComponent({ name: 'StatChart' })
    expect(chart.props('labels')).toEqual(['2026-12-24', '2026-12-25'])
    expect(chart.props('series').map((s) => [s.label, s.values])).toEqual([['People sharing', [2, 3]], ['People who opened a shared link', [5, 15]]])
  })

  it('sets people who came through a shared link beside the new people who came another way', async () => {
    const w = await open()
    const section = w.find('[aria-labelledby="shp-compare"]')
    expect(section.findAll('thead th').slice(1).map((c) => c.text())).toEqual(['Through a shared link', 'Some other way'])
    const rows = Object.fromEntries(section.findAll('tbody tr').map((r) => [r.find('th').text(), r.findAll('td').map((c) => c.text())]))
    expect(rows).toEqual({
      'New visitors': ['14', '30'],
      'Signed up': ['3 (21%)', '1 (3%)'],
      'Came back': ['33%', '12%'],
      'Pages each': ['4.5', '2'],
      'Time on site': ['2m', '30s'],
    })
  })

  it('shows an error for the people numbers, and still loads', async () => {
    statsApi.shares.mockResolvedValue(data)
    statsApi.shareDrivers.mockRejectedValue(new Error('down'))
    const w = make()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
})

