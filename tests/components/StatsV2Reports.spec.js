import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  siteUsage: vi.fn(), features: vi.fn(), events: vi.fn(), eventDetail: vi.fn(), themes: vi.fn(), shareDrivers: vi.fn(), shares: vi.fn(), overview: vi.fn(), dailyXp: vi.fn(),
  followers: vi.fn(), discord: vi.fn(), imports: vi.fn(),
}))
vi.mock('@/api/stats', () => ({ statsApi: api }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))

import StatsV2Actions from '@/components/admin/statsv2/StatsV2Actions.vue'
import StatsV2Discord from '@/components/admin/statsv2/StatsV2Discord.vue'
import StatsV2Followers from '@/components/admin/statsv2/StatsV2Followers.vue'
import StatsV2Growth from '@/components/admin/statsv2/StatsV2Growth.vue'
import StatsV2Imports from '@/components/admin/statsv2/StatsV2Imports.vue'
import StatsV2Parts from '@/components/admin/statsv2/StatsV2Parts.vue'
import StatsV2Sharing from '@/components/admin/statsv2/StatsV2Sharing.vue'
import StatsV2Themes from '@/components/admin/statsv2/StatsV2Themes.vue'

const stubs = { RouterLink: RouterLinkStub, StatChart: true, PlayerAvatar: true, PlayerBadge: true, HardcoreTag: true, CopyButton: true }
const days = ['2026-12-27', '2026-12-28', '2026-12-29']
const run = async (comp, props = { days: 30 }) => {
  const w = mount(comp, { props, global: { stubs } })
  await flushPromises()
  return w
}

beforeEach(() => {
  api.siteUsage.mockResolvedValue({ people: 3, visits: 5, areas: [{ key: 'player', ms: 120000, avgMs: 40000, people: 3, views: 10 }, { key: 'planner', ms: 60000, avgMs: 20000, people: 2, views: 20 }], actions: [] })
  api.features.mockResolvedValue({ labels: days, features: [{ key: 'player', total: 40, daily: [10, 15, 15] }, { key: 'planner', total: 20, daily: [5, 5, 10] }] })
  api.events.mockResolvedValue({ events: [{ name: 'share_clicked', total: 12, today: 4, accounts: 2, daily: [4, 4, 4] }, { name: 'spa_page_view', total: 50, today: 9, accounts: 0, daily: [10, 20, 20] }] })
  api.eventDetail.mockResolvedValue({ breakdown: { kind: [{ value: 'record', n: 3 }] } })
  api.themes.mockResolvedValue({ wearing: 4, claimed: 40, tried: { people: 10, visitors: 6, owners: 4 }, steps: [{ key: 'opened', label: 'Opened the themes', people: 20 }, { key: 'tried', label: 'Tried one', people: 10 }, { key: 'claimed', label: 'Started a claim', people: 2 }], worn: [{ theme: 'classic', n: 3 }], triedThemes: [{ theme: 'classic', n: 5 }], players: [{ username: 'zezima', displayName: 'Zezima', theme: 'classic' }] })
  const group = { fresh: 5, signups: 1, cameBack: { n: 1, of: 4 }, pages: 3, ms: 90000 }
  api.shareDrivers.mockResolvedValue({ totals: { sharers: 4, shares: 6, visitors: 9, fresh: 5, signups: 1, claimed: 1 }, daily: days.map((day) => ({ day, sharers: 1, visitors: 2 })), kinds: [{ kind: 'record', label: 'Record', sharers: 2, shares: 3, visitors: 5, fresh: 4, signups: 1, methods: { link: 3 } }], all: group, others: { ...group, fresh: 20 } })
  api.shares.mockResolvedValue({ totals: { siteVisits: 100, visits: 9 }, items: [{ kind: 'record', item: 'zezima', label: 'Record', player: 'zezima', visits: 5, shares: 3, methods: { link: 3 }, sources: [] }], sources: [{ source: 'direct', label: 'Direct or app', visits: 9 }], players: [], playersBy: {}, signups: { accounts: 4, fromShares: 1, claimed: 1, lines: [] }, invites: { totals: { people: 2, shares: 5, visits: 9, signups: 3, claimed: 2 }, people: [{ player: 'Mira', shares: 3, visits: 6, signups: 2, claimed: 2 }, { player: 'Zezima', shares: 2, visits: 3, signups: 1, claimed: 0 }] } })
  api.overview.mockResolvedValue({ growth: [{ key: 'accounts', label: 'Accounts', total: 50, added: 3, daily: [0, 1, 2] }], feed: [] })
  api.dailyXp.mockResolvedValue({ days: days.map((day) => ({ day, xp: 1000 })) })
  api.followers.mockResolvedValue({ days: 30, totals: { follows: 20, accounts: 8 }, players: [{ username: 'zezima', displayName: 'Zezima', followers: 12, added: 2, mode: 'main', badge: null, claimed: true }] })
  api.discord.mockResolvedValue({ uses: 100, dmUses: 10, people: 20, dmPeople: 4, servers: 3, problems: { timed: 50, sorries: 2, errors: 1 }, daily: days.map((day) => ({ day, uses: 30 })), commands: [{ command: 'stats', uses: 60, sorries: 2, errors: 1, slow: 0, avgMs: 800 }], topPlayers: [{ username: 'zezima', displayName: 'Zezima', uses: 9, days: 3 }], linked: { total: 5, recent: 1, list: [] }, serverList: [] })
  api.imports.mockResolvedValue({
    clanImports: [{ id: 1, slug: 'wrath', name: 'Wrath', status: 'running', added: 40, total: 100, remaining: 60, skipped: 0, historyFilling: 2, startedAt: new Date().toISOString() }],
    history: { running: [], waiting: [], waitingTotal: 0, waitingForPeople: 0, waitingForClans: 0, unfinished: 0 },
    allowance: { hour: 10, minute: 1, day: 100, limits: { hour: 100, minute: 20, day: 1000 }, keyed: false },
  })
})

describe('the rest of the new statistics reports', () => {
  it.each([
    [StatsV2Parts, 'Parts of the site'],
    [StatsV2Actions, 'Actions'],
    [StatsV2Themes, 'Themes'],
    [StatsV2Sharing, 'Sharing'],
    [StatsV2Growth, 'Site growth'],
    [StatsV2Followers, 'Most followed'],
    [StatsV2Discord, 'Discord bot'],
    [StatsV2Imports, 'Imports'],
  ])('%# opens with the page name and one line of facts', async (comp, title) => {
    const w = await run(comp, comp === StatsV2Imports ? {} : { days: 30 })
    expect(w.find('.sv2-pghead .sv2-h').text()).toBe(title)
    expect(w.find('.sv2-pghead .sv2-headline').text().length).toBeGreaterThan(15)
    expect(w.findAll('.sv2-pghead')).toHaveLength(1)
    w.unmount()
  })

  it('Parts of the site shows time, views and a table', async () => {
    const w = await run(StatsV2Parts)
    expect(w.find('.sv2-vsum-figs').text()).toContain('People')
    expect(w.text()).toContain('Where the time goes')
    expect(w.find('.sv2-pgt').exists()).toBe(true)
    w.unmount()
  })

  it('Actions lists what was used and opens an event', async () => {
    const w = await run(StatsV2Actions)
    expect(w.find('.sv2-vsum-figs').text()).toContain('Things people did')
    await w.find('.sv2-pgt-page').trigger('click')
    await flushPromises()
    expect(w.find('.sv2-pgt-detail').text()).toContain('record')
    w.unmount()
  })

  it('Themes shows the steps, worn and tried', async () => {
    const w = await run(StatsV2Themes)
    expect(w.findAll('.sv2-th-steps li')).toHaveLength(3)
    expect(w.text()).toContain('Worn now')
    expect(w.text()).toContain('Zezima')
    w.unmount()
  })

  it('Sharing opens with a sentence and figures', async () => {
    const w = await run(StatsV2Sharing)
    expect(w.find('.sv2-pghead .sv2-headline').text()).toContain('4 people shared a link')
    expect(w.findAll('.sv2-vsum-figs > div')).toHaveLength(4)
    expect(w.text()).toContain('Which links bring people in')
    w.unmount()
  })

  it('Sharing lists how each person\'s friend invite link did: opened, signed up and claimed', async () => {
    const w = await run(StatsV2Sharing)
    const rows = w.findAll('section[aria-labelledby="sv2-sh-inv"] tbody tr')
    expect(w.find('#sv2-sh-inv').text()).toContain('Friend invite links')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Mira')
    expect(rows[0].findAll('td').map((td) => td.text())).toEqual(['3', '6', '2', '2'])
    w.unmount()
  })

  it('Sharing keeps a sign-up percentage apart from its count', async () => {
    const w = await run(StatsV2Sharing)
    const pct = w.find('.sv2-table td small.sv2-pct')
    expect(pct.exists()).toBe(true)
    expect(pct.text()).toMatch(/%$/)
    w.unmount()
  })

  it('Site growth charts one line and lists the others', async () => {
    const w = await run(StatsV2Growth)
    expect(w.findAll('.sv2-grow li').length).toBeGreaterThanOrEqual(2)
    await w.findAll('.sv2-grow button')[1].trigger('click')
    expect(w.findAll('.sv2-grow button.on')).toHaveLength(1)
    w.unmount()
  })

  it('Most followed lists the players', async () => {
    const w = await run(StatsV2Followers)
    expect(w.find('.sv2-fol').text()).toContain('Zezima')
    expect(w.find('.sv2-fol').text()).toContain('12')
    w.unmount()
  })

  it('Discord bot shows commands and how they went', async () => {
    const w = await run(StatsV2Discord)
    expect(w.find('.sv2-vsum-figs').text()).toContain('Commands run')
    expect(w.text()).toContain('How each command went')
    w.unmount()
  })

  it('Imports says when it is safe to deploy and lists the clan imports', async () => {
    const w = await run(StatsV2Imports, {})
    expect(w.find('.sv2-im-deploy').text()).toContain('Deploying now would pause')
    expect(w.find('.sv2-list').text()).toContain('Wrath')
    w.unmount()
  })
})
