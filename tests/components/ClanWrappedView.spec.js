// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanWrappedView from '@/views/ClanWrappedView.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({
  clansApi: {
    wrapped: vi.fn(),
    get: vi.fn(),
    wrappedImageUrl: (slug, year) => `/api/clans/${slug}/wrapped/image.png?year=${year}`,
    wrappedPageUrl: (slug, year) => `https://tickgains.test/clans/${slug}/wrapped?year=${year}`,
  },
}))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))
// The player pictures read the players and pictures stores, which these tests do not need.
vi.mock('@/components/PlayerAvatar.vue', () => ({ default: { name: 'PlayerAvatar', template: '<i class="avatar-stub" />' } }))

const wrapped = {
  year: 2026,
  clan: { name: 'The Killer Clan', slug: 'tkc' },
  memberCount: 3,
  activeMembers: 2,
  newMembers: 1,
  totalXp: 8_000_000,
  totals: { levels: 120, kills: 90, clues: 5, activeDays: 40, longestStreak: 9, ninetyNines: 1 },
  identity: { key: 'combat', share: 62 },
  topGainers: [
    { username: 'ann', displayName: 'Ann', xp: 5_000_000, skill: 'Mining' },
    { username: 'bob', displayName: 'Bob', xp: 3_000_000, skill: 'Slayer' },
    { username: 'cy', displayName: 'Cy', xp: 1_000_000, skill: null },
    { username: 'di', displayName: 'Di', xp: 500_000, skill: 'Fishing' },
  ],
  skills: [{ name: 'Slayer', xp: 4_500_000, share: 56, top: { displayName: 'Bob', xp: 3_000_000 } }],
  busiestDay: { day: '2026-03-02', xp: 900_000 },
  busiestMonth: { name: 'March', xp: 1_000_000 },
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((name) => ({ name, xp: name === 'March' ? 1_000_000 : 0 })),
  weekdays: [0, 0, 900_000, 0, 0, 100_000, 0],
  calendar: Array.from({ length: 365 }, (_, i) => (i === 60 ? 900_000 : i === 61 ? 100_000 : 0)),
  awards: [
    { key: 'mvp', winner: { username: 'ann', displayName: 'Ann' }, value: 5_000_000 },
    { key: 'streak', winner: { username: 'bob', displayName: 'Bob' }, value: 9 },
    { key: 'unheardof', winner: { username: 'bob', displayName: 'Bob' }, value: 1 },
  ],
  achievements: [
    { key: 'xp', fmt: 'xp', value: 8_000_000, tiers: [100e6, 500e6, 1e9, 5e9, 10e9], level: 0, next: 100e6 },
    { key: 'members', fmt: 'num', value: 300, tiers: [10, 25, 50, 100, 250], level: 5, next: null },
  ],
  ninetyNines: { count: 1, shown: [{ displayName: 'Ann', skill: 'Mining' }] },
  bosses: [{ name: 'Zulrah', kills: 90, top: { displayName: 'Ann', kills: 60 } }],
  competitions: { count: 2, winners: [{ displayName: 'Ann', count: 2 }], list: [{ title: 'Spring race', entrants: 12, winner: 'Ann', gain: 500_000 }] },
  bingos: { count: 0, winners: [] },
  roster: [['ann', 'Ann', 5_000_000, 30, 9, 'Mining'], ['bob', 'Bob', 3_000_000, 20, 4, 'Slayer'], ['cy', 'Cy', 1_000_000, 5, 1, null], ['di', 'Di', 500_000, 2, 1, 'Fishing']],
}

async function open(res) {
  clansApi.wrapped.mockResolvedValue(res)
  clansApi.get.mockResolvedValue({ clan: { name: 'The Killer Clan' } })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: ClanWrappedView },
      { path: '/clans/:slug', name: 'clan', component: { template: '<div />' } },
      { path: '/clans', name: 'clans', component: { template: '<div />' } },
      { path: '/player/:username', name: 'playerDetail', component: { template: '<div />' } },
    ],
  })
  router.push('/clans/tkc/wrapped')
  await router.isReady()
  const w = mount(ClanWrappedView, { global: { plugins: [router] } })
  await flushPromises()
  return w
}

beforeEach(() => {
  Object.values(clansApi).forEach((f) => f.mockReset?.())
  // No count-up or slide-in animation in the tests.
  window.matchMedia = vi.fn(() => ({ matches: true }))
})

describe('Clan Wrapped page', () => {
  it('tells the clan year: the big number, top gainers, skills, highlights, bosses and races', async () => {
    const w = await open({ year: 2026, wrapped })
    expect(w.find('h1').text()).toBe('Clan Wrapped 2026')
    expect(w.find('.cwy-num').text()).toBe('8M')
    expect(w.text()).toContain("That is 1% of a maxed account's XP.")
    expect(w.text()).toContain('A clan of fighters.')
    expect(w.find('.cwy-podium').text()).toContain('Ann')
    expect(w.text()).toContain('Slayer')
    expect(w.text()).toContain('March')
    expect(w.text()).toContain('Zulrah')
    expect(w.text()).toContain('Spring race')
    expect(w.text()).not.toContain('Bingo won by')
    expect(w.find('a[href^="https://twitter.com/intent/tweet"]').exists()).toBe(true)
  })

  it('stands the winner between second and third on the podium', async () => {
    const w = await open({ year: 2026, wrapped })
    expect([...w.findAll('.cwy-podium li')].map((li) => li.find('.cwy-name').text())).toEqual(['Bob', 'Ann', 'Cy'])
    // Fourth place on is a list.
    expect(w.find('.cwy-rank-row .cwy-name').text()).toBe('Di')
  })

  it('gives each award its title and its number, and leaves out one it has no words for', async () => {
    const w = await open({ year: 2026, wrapped })
    const items = w.findAll('.cwy-award')
    expect(items).toHaveLength(2)
    expect(items[0].text()).toContain('Clan MVP')
    expect(items[0].text()).toContain('+5M XP')
    expect(items[1].text()).toContain('Iron will')
    expect(items[1].text()).toContain('9 days in a row')
  })

  it('shows the achievement tiers, what is next, and the tally', async () => {
    const w = await open({ year: 2026, wrapped })
    const items = w.findAll('.cwy-ach-item')
    expect(items[0].classes()).toContain('locked')
    expect(items[0].text()).toContain('Next: 100M (8%)')
    expect(items[1].classes()).toContain('maxed')
    expect(items[1].text()).toContain('Legendary')
    expect(items[1].text()).toContain('Every tier unlocked')
    expect(w.find('.cwy-tally').text()).toContain('5 of 10 tiers unlocked')
  })

  it('draws the year at a glance, with the busiest weekday named', async () => {
    const w = await open({ year: 2026, wrapped })
    expect(w.findAll('.cwy-heat-row')).toHaveLength(12)
    expect(w.findAll('.cwy-cell.l4').length).toBeGreaterThan(0)
    expect(w.find('.cwy-week-line').text()).toContain('Wednesdays')
    expect(w.find('.cwy-week-line').text()).toContain('90%')
  })

  it('lets a member find themselves among everyone', async () => {
    const w = await open({ year: 2026, wrapped })
    expect(w.findAll('.cwy-person')).toHaveLength(4)
    await w.find('.cwy-find input').setValue('fish')
    expect(w.findAll('.cwy-person')).toHaveLength(0)
    expect(w.find('.cwy-find-none').text()).toContain('No one called "fish"')
    await w.find('.cwy-find input').setValue('di')
    expect(w.findAll('.cwy-person').map((p) => p.find('.cwy-name').text())).toEqual(['Di'])
    expect(w.find('.cwy-find-note').text()).toBe('1 member matches.')
    expect(w.find('.cwy-person').text()).toContain('Top 100%')
  })

  it('says there is not a year yet when the server has nothing to tell', async () => {
    const w = await open({ year: 2026, wrapped: null })
    expect(w.text()).toContain('There is not a year to look back on yet')
    expect(w.find('.cwy-num').exists()).toBe(false)
  })

  it('says nothing about gathering history when nothing is still coming in', async () => {
    const w = await open({ year: 2026, wrapped, filling: { members: 0, adding: 0 } })
    expect(w.find('.cwy-filling').exists()).toBe(false)
  })

  it('says the history is still being gathered, and how much, while an import is filling in', async () => {
    const w = await open({ year: 2026, wrapped, filling: { members: 3, adding: 1 } })
    const note = w.find('.cwy-filling')
    expect(note.attributes('role')).toBe('status')
    expect(note.text()).toContain("Still gathering this clan's history")
    expect(note.text()).toContain('1 member is still being added.')
    expect(note.text()).toContain("3 members' past XP is still on its way.")
    expect(note.text()).toContain('numbers below grow')
  })

  it('says it too when there is nothing to show yet', async () => {
    const w = await open({ year: 2026, wrapped: null, filling: { members: 1, adding: 0 } })
    expect(w.find('.cwy-filling').text()).toContain("1 member's past XP is still on its way.")
    expect(w.find('.cwy-filling').text()).toContain('numbers show up here')
    expect(w.text()).toContain('There is not a year to look back on yet')
  })

  it('shows no year dropdown when the clan has only one year to look back on', async () => {
    const w = await open({ year: 2026, years: [2026], wrapped })
    expect(w.find('.cwy-pick').exists()).toBe(false)
  })

  it('shows the year in a dropdown that lists each year the server gives, and no other', async () => {
    const w = await open({ year: 2026, years: [2026, 2024], wrapped })
    expect(w.find('.cwy-pick .ssel-btn').text()).toBe('2026')
    expect(w.find('.ssel-menu').exists()).toBe(false)
    await w.find('.cwy-pick .ssel-btn').trigger('click')
    expect(w.findAll('.cwy-pick [role="option"]').map((t) => t.text().replace('✓', '').trim())).toEqual(['2026', '2024'])
  })
})
