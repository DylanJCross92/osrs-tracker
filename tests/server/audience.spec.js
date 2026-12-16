import { describe, expect, it } from 'vitest'
import { actionGroup, audienceStart, landingPlayer, summarizeAudience, weekStart } from '../../server/src/utils/audience.js'

const today = '2026-12-03'
const at = (day, time = '15:00:00') => `${day}T${time}Z`
// One person on one day.
const row = (pk, day, firstDay, daysEver, extra = {}) => ({ pk, day, pages: 2, interacted: true, first: at(day), last: at(day, '15:05:00'), firstDay, daysEver, ...extra })
const a = `v:${'a'.repeat(32)}`
const b = `v:${'b'.repeat(32)}`
const scanner = `v:${'c'.repeat(32)}`

const rows = [
  // An account that first came three weeks ago and again today.
  row('a:1', '2026-11-11', '2026-11-11', 3, { pages: 1 }),
  row('a:1', '2026-11-30', '2026-11-11', 3, { pages: 5 }),
  row('a:1', today, '2026-11-11', 3, { pages: 6 }),
  // New this week and back the next day.
  row(a, '2026-12-01', '2026-12-01', 2),
  row(a, '2026-12-02', '2026-12-01', 2),
  // New yesterday, one page, never again.
  row(b, '2026-12-02', '2026-12-02', 1, { pages: 1 }),
  // Opened a page and was gone in a second, touching nothing.
  row(scanner, '2026-12-02', '2026-12-02', 1, { pages: 1, interacted: false, last: at('2026-12-02', '15:00:01') }),
]
const out = summarizeAudience({
  rows,
  whatRows: [
    { pk: 'a:1', name: 'spa_page_view', area: 'planner', n: 4 },
    { pk: a, name: 'spa_page_view', area: '', n: 2 },
    { pk: b, name: 'spa_page_view', area: '', n: 1 },
    { pk: scanner, name: 'spa_page_view', area: '', n: 1 },
    { pk: a, name: 'player_search', area: '', n: 3 },
    { pk: a, name: 'plan_share', area: '', n: 1 },
    { pk: b, name: 'player_search', area: '', n: 1 },
  ],
  landings: [{ pk: a, area: 'player' }, { pk: b, area: '' }],
  days: 7,
  today,
  since: '2026-11-01',
  shipAt: '2026-11-01T00:00:00Z',
  untrackedViews: 9,
})

describe('the visitor summary', () => {
  it('counts people once, leaves out what only opened a page, and says who came back', () => {
    expect(out.totals).toMatchObject({ people: 3, signedIn: 1, fresh: 2, silent: 1, untrackedViews: 9, today: 1 })
    expect(out.totals.cameBack).toEqual({ n: 2, of: 3 })
    expect(out.totals.newCameBack).toEqual({ n: 1, of: 2 })
    expect(out.daily).toHaveLength(7)
    expect(out.daily.find((d) => d.day === '2026-12-02')).toEqual({ day: '2026-12-02', people: 2, fresh: 1, returning: 1 })
    expect(out.frequency.map((f) => f.n)).toEqual([1, 2, 0, 0])
    // Pages in these 7 days: 1, 4 and 11.
    expect(out.depth.map((d) => d.n)).toEqual([1, 0, 1, 1])
  })

  it('shows what people did, where they went and where new ones started', () => {
    expect(out.areas.map((x) => [x.area, x.people])).toEqual([['home', 2], ['planner', 1]])
    expect(out.actions.find((x) => x.key === 'search')).toMatchObject({ people: 2, newPeople: 2, newBack: 1 })
    expect(out.actions.find((x) => x.key === 'share')).toMatchObject({ people: 1, newBack: 1 })
    expect(out.landings).toEqual(expect.arrayContaining([{ area: 'player', people: 1, back: 1 }, { area: 'home', people: 1, back: 0 }]))
  })

  it('follows each week of new people into the weeks after it', () => {
    const week = out.cohorts.find((c) => c.week === '2026-11-09')
    expect(week.size).toBe(1)
    expect(week.after.map((x) => x?.pct ?? null)).toEqual([0, 0, 100, null])
    expect(week.after[2].soFar).toBe(true)
  })

  it('compares with the days before only when the records reach back that far', () => {
    expect(out.totals.previous).toBe(0)
    expect(summarizeAudience({ rows, days: 7, today, since: '2026-11-28' }).totals.previous).toBeNull()
  })

  it('names the actions it knows and ignores the rest', () => {
    expect(actionGroup('clan_share')).toBe('share')
    expect(actionGroup('session_link_copy')).toBe('share')
    expect(actionGroup('record_share_open')).toBeNull()
    expect(actionGroup('quest_tracker_toggled')).toBe('quests')
    // Fired by every box that loads a typed name (Wrapped, quick tools, clan join), so it says nothing about the quest tracker.
    expect(actionGroup('tracker_player_loaded')).toBeNull()
    expect(actionGroup('search_suggestions_shown')).toBeNull()
  })

  it('asks for rows far enough back for the range, the comparison and the weeks', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30')
    expect(audienceStart(7, today)).toBe('2026-10-26')
    expect(audienceStart(90, today)).toBe('2026-06-07')
  })
})

describe('where new people came from', () => {
  const sharer = `v:${'d'.repeat(32)}`
  const res = summarizeAudience({
    rows,
    landings: [
      { pk: a, path: '/player/Zezima/wrapped', at: at('2026-12-01'), source: 'discord', site: 'discord.com', linkKind: 'wrapped', linkItem: 'zezima' },
      // Arrived before sources were kept, on someone's profile.
      { pk: b, path: '/player/Lynx%20Titan', at: at('2026-12-02') },
    ],
    shares: [
      { pk: sharer, kind: 'wrapped', item: 'Zezima', at: at('2026-11-30') },
      { pk: 'a:1', kind: 'wrapped', item: 'Zezima', at: at('2026-12-01', '09:00:00') },
      // After the visit, and the visitor's own: neither sent them.
      { pk: sharer, kind: 'wrapped', item: 'Zezima', at: at('2026-12-02') },
      { pk: a, kind: 'wrapped', item: 'Zezima', at: at('2026-12-01', '10:00:00') },
    ],
    days: 7,
    today,
  }).origins

  it('counts new people by source and says how many came back', () => {
    expect(res.sources).toEqual([{ source: 'discord', label: 'Discord', signups: 0, claimed: 0, people: 1, back: 1, of: 1 }])
    expect(res.sites[0]).toMatchObject({ site: 'discord.com', people: 1 })
    expect(res.unknown).toBe(1)
  })

  it('names the player on the page or link, and who most likely shared it', () => {
    expect(res.players.find((p) => p.player === 'zezima')).toMatchObject({ people: 1, via: ['Wrapped'], from: ['Discord'], sharers: [{ key: 'a:1' }] })
    expect(res.players.find((p) => p.player === 'lynx titan')).toMatchObject({ via: ['Profile page'], sharers: [] })
    expect(res.sharers).toEqual([{ key: 'a:1', people: 1, back: 1, of: 1 }])
  })

  it('says how many of a source\'s new people signed up, and how many of those claimed a player', () => {
    const made = [
      row('a:7', '2026-12-02', '2026-12-02', 1),
      row('a:8', '2026-12-02', '2026-12-02', 1),
      row(b, '2026-12-02', '2026-12-02', 1),
      // An old account: it came from ChatGPT once, but was not new in this time.
      row('a:9', '2026-12-02', '2026-10-01', 9),
    ]
    const landings = ['a:7', 'a:8', b, 'a:9'].map((pk) => ({ pk, at: at('2026-12-02'), source: 'chatgpt' }))
    const out = summarizeAudience({ rows: made, landings, accounts: [{ id: 7, claimed: true }, { id: 8, claimed: false }, { id: 99, claimed: true }], days: 7, today })
    expect(out.origins.sources).toEqual([expect.objectContaining({ source: 'chatgpt', people: 3, signups: 2, claimed: 1 })])
  })

  it('reads the player from a first page', () => {
    expect(landingPlayer({ path: '/challenge/Zezima' })).toEqual({ player: 'zezima', via: 'Challenge' })
    expect(landingPlayer({ path: '/campfires/mining?player=Zed+One' })).toEqual({ player: 'zed one', via: 'Campfire' })
    expect(landingPlayer({ path: '/planner' })).toBeNull()
  })
})
