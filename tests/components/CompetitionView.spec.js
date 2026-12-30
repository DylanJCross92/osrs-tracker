// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import CompetitionView from '@/views/CompetitionView.vue'
import CompetitionLadder from '@/components/competition/CompetitionLadder.vue'
import CompetitionTrace from '@/components/competition/CompetitionTrace.vue'
import { competitionsApi } from '@/api/clans'
import { setActivePinia, createPinia } from 'pinia'

vi.mock('@/api/clans', () => ({ competitionsApi: { get: vi.fn(), trace: vi.fn(), cancel: vi.fn(), imageUrl: () => '/x.png' } }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatars: vi.fn(async () => ({ avatars: {}, themes: {}, offHiscores: {} })), avatarUrl: () => '' } }))
let me = ''
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ isMine: (r) => !!me && r?.displayName === me }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))
vi.mock('vue-router', async (orig) => ({ ...(await orig()), useRoute: () => ({ params: { id: '7' } }), useRouter: () => ({ push: vi.fn() }) }))

const row = (rank, name, gain, extra = {}) => ({ rank, username: name.toLowerCase(), displayName: name, gain, startXp: 0, currentXp: gain, pending: false, joinedLate: false, skillGains: { Mining: gain }, ...extra })
const competition = (status = 'finished') => ({
  competition: { id: 7, title: 'Mining Week', metric: 'skill_xp', skill: 'Mining', status, startsAt: '2026-12-14T00:00:00Z', endsAt: '2026-12-21T00:00:00Z', clan: { slug: 'c', name: 'Clan', openJoin: false } },
  standings: [row(1, 'Ann', 7_440_000), row(2, 'Bob', 6_050_000, { gapToAbove: 1_390_000 }), row(3, 'Cy', 3_610_000, { gapToAbove: 2_440_000 }), row(4, 'Di', 0, { gapToAbove: 3_610_000 })],
  entrants: 4,
  history: [],
  viewer: { role: null, canManage: false, canInvite: false, inviteToken: null },
})
const trace = {
  times: ['2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z', '2026-12-16T00:00:00Z', '2026-12-17T00:00:00Z'],
  series: [
    { username: 'ann', displayName: 'Ann', values: [0, 1_000_000, 2_000_000, 7_440_000] },
    { username: 'bob', displayName: 'Bob', values: [0, 2_000_000, 4_000_000, 6_050_000] },
  ],
  totals: [0, 3_000_000, 6_000_000, 17_100_000],
}
const mountIt = async () => {
  const w = mount(CompetitionView, { global: { stubs: { RouterLink: RouterLinkStub, CompetitionShareModal: true, ClanInviteModal: true, ClanAskToJoin: true, PageSkeleton: true, ShareIcon: true } } })
  await flushPromises()
  return w
}

describe('a competition page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    me = ''
    competitionsApi.get.mockResolvedValue(competition())
    competitionsApi.trace.mockResolvedValue(trace)
  })

  it('puts the leaders on a ladder, with how far behind written between them', async () => {
    const w = await mountIt()
    const ladder = w.findComponent(CompetitionLadder)
    expect(ladder.exists()).toBe(true)
    expect(ladder.findAll('.cr-rung .cr-rung-name').map((n) => n.text())).toEqual(['Ann', 'Bob', 'Cy'])
    expect(ladder.find('.cr-rung.is-lead small').text()).toBe('Winner')
    expect(ladder.findAll('.cr-rung-gap').map((n) => n.text())).toEqual(['1.39M XPapart', '2.44M XPapart'])
    expect(w.find('#cr-now-h').text()).toBe('The winner')
  })

  it('shows how much the whole group has gained, big', async () => {
    const w = await mountIt()
    expect(w.find('.cr-total b').text()).toBe('17.1M XP')
    expect(w.find('.cr-total span').text()).toBe('from 3 of 4 players')
  })

  it('shows no top skills for a one-skill race, and the top three for an overall one', async () => {
    const w = await mountIt()
    expect(w.find('.cr-topskills').exists()).toBe(false)
    const base = competition()
    competitionsApi.get.mockResolvedValue({ ...base, competition: { ...base.competition, metric: 'overall_xp', skill: '' } })
    const o = await mountIt()
    // Mining 17.1M, then the rest: only the three biggest are listed.
    const withMore = { ...base.standings[0], skillGains: { Mining: 5_000_000, Attack: 900_000, Slayer: 700_000, Fishing: 100_000 } }
    competitionsApi.get.mockResolvedValue({ ...base, standings: [withMore, ...base.standings.slice(1)], competition: { ...base.competition, metric: 'overall_xp', skill: '' } })
    const m = await mountIt()
    expect(m.findAll('.cr-topskills li').map((li) => li.find('span').text())).toEqual(['Mining', 'Attack', 'Slayer'])
  })

  it('shows the visitor where they stand, with the two beside them, only when they are in the race', async () => {
    expect((await mountIt()).find('.cr-you').exists()).toBe(false)
    me = 'Bob'
    const w = await mountIt()
    expect(w.find('.cr-you-stats .is-rank').text()).toBe('#2')
    expect(w.findAll('.cr-nb').map((li) => li.find('.cr-you-name').text())).toEqual(['Ann', 'Cy'])
    expect(w.find('.cr-nb.is-above .cr-nb-gap').text()).toContain('ahead')
    expect(w.find('.cr-nb.is-below .cr-nb-gap').text()).toContain('behind')
    expect(w.find('.cr-ys').text()).not.toContain('Bob')
  })

  it('tells a visitor who is in the race but has gained nothing where they are', async () => {
    me = 'Di'
    const w = await mountIt()
    expect(w.find('.cr-you-stats').exists()).toBe(false)
    expect(w.find('.cr-you-idle').text()).toContain("You're in, but you haven't gained any")
  })

  it('shows one calm block, not empty charts, when nobody has gained anything yet', async () => {
    me = 'Bob'
    const base = competition('running')
    competitionsApi.get.mockResolvedValue({ ...base, standings: base.standings.map((r) => ({ ...r, gain: 0, gapToAbove: 0 })) })
    const w = await mountIt()
    expect(w.find('.cr-fresh-big').text()).toBe('Everyone starts from zero.')
    expect(w.find('.cr-fresh-sub').text()).toContain('You are in, Bob.')
    for (const gone of ['.cr-board', '.cr-now', '.cr-you', '.cr-feed', '#cr-trace-h']) expect(w.find(gone).exists()).toBe(false)
    expect(w.find('#cr-quiet-h').text()).toContain('At the starting line')
    expect(w.findAll('.cr-quiet-chip')).toHaveLength(4)
  })

  it('gives a player still waiting for their start no rank number', async () => {
    const base = competition('running')
    competitionsApi.get.mockResolvedValue({ ...base, standings: [...base.standings, { ...row(250, 'Ed', 0), pending: true }] })
    const w = await mountIt()
    const ranks = w.findAll('.cr-row .cr-rank').map((r) => r.text())
    expect(ranks).toEqual(['1', '2', '3', '–'])
  })

  it('lists what happened along the way, newest first', async () => {
    const w = await mountIt()
    const lines = w.findAll('.cr-feed li').map((li) => li.find('b').text())
    expect(lines.some((l) => l === 'Ann took the lead')).toBe(true)
    expect(lines.some((l) => /gained together$/.test(l))).toBe(true)
  })

  it('keeps Cancel in a menu for managers, two presses to confirm', async () => {
    const base = competition('running')
    competitionsApi.get.mockResolvedValue({ ...base, viewer: { ...base.viewer, canManage: true } })
    const w = await mountIt()
    expect(w.find('.cr-more-item').exists()).toBe(false)
    await w.find('.cr-more-btn').trigger('click')
    expect(w.find('.cr-more-item').text()).toBe('Cancel competition')
    await w.find('.cr-more-item').trigger('click')
    expect(w.find('.cr-more-item').text()).toBe('Press again to cancel it')
  })

  it('draws the race trace and ranks everyone who gained something', async () => {
    const w = await mountIt()
    expect(w.findComponent(CompetitionTrace).exists()).toBe(true)
    expect(w.findAll('.cr-row .cr-name').map((n) => n.text())).toEqual(['Ann', 'Bob', 'Cy'])
  })

  it('keeps players who gained nothing out of the ranked list, in a greyed "Not active" group', async () => {
    const w = await mountIt()
    expect(w.findAll('.cr-row .cr-name').map((n) => n.text())).not.toContain('Di')
    expect(w.find('#cr-quiet-h').text()).toContain('Not active')
    expect(w.findAll('.cr-quiet-chip').map((c) => c.text())).toEqual(['Di'])
  })

  it('has no Not active group when everyone gained something', async () => {
    competitionsApi.get.mockResolvedValue({ ...competition(), standings: competition().standings.slice(0, 3) })
    const w = await mountIt()
    expect(w.find('.cr-quiet').exists()).toBe(false)
  })

  it('still works when the trace cannot be had', async () => {
    competitionsApi.trace.mockRejectedValue(new Error('no'))
    const w = await mountIt()
    expect(w.findComponent(CompetitionTrace).exists()).toBe(false)
    expect(w.findAll('.cr-row')).toHaveLength(3)
    expect(w.findComponent(CompetitionLadder).exists()).toBe(true)
  })

  it('says what wins it, in one sentence, and how many days it runs', async () => {
    const w = await mountIt()
    expect(w.find('.cr-goal').text()).toMatch(/^Whoever gets the most Mining XP between .* and .* wins\.$/)
  })

  it('has no leaders block while nobody has gained, and says how it stands for one that has not started', async () => {
    competitionsApi.get.mockResolvedValue({ ...competition('scheduled'), standings: [row(1, 'Ann', 0, { pending: true })], entrants: 1 })
    const w = await mountIt()
    expect(w.findComponent(CompetitionLadder).exists()).toBe(false)
    expect(competitionsApi.trace).not.toHaveBeenCalled()
  })
})

describe('the race trace chart', () => {
  it('lists the leading players as buttons that hide and show their lines', async () => {
    const w = mount(CompetitionTrace, { props: { trace, formatValue: String }, attachTo: document.body })
    const buttons = w.findAll('.cr-legend-btn')
    expect(buttons.map((b) => b.text())).toEqual(['Ann', 'Bob'])
    expect(buttons[0].attributes('aria-pressed')).toBe('true')
    await buttons[1].trigger('click')
    expect(buttons[1].attributes('aria-pressed')).toBe('false')
    // The last line on the chart cannot be hidden.
    await buttons[0].trigger('click')
    expect(buttons[0].attributes('aria-pressed')).toBe('true')
    w.unmount()
  })
})
