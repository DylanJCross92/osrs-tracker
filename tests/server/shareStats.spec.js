import { describe, it, expect } from 'vitest'
import { cleanHost, cleanItem, cleanShare, cleanVisit, playerOf, summarize, summarizeItems, playersByPeriod, summarizePlayers, summarizeInvites, summarizeSignups, summarizeTraffic } from '../../server/src/utils/shareStats.js'

describe('request cleaning', () => {
  it('accepts only known shares', () => {
    expect(cleanShare({ kind: 'record', method: 'image' })).toEqual({ kind: 'record', method: 'image' })
    expect(cleanShare({ kind: 'nonsense', method: 'link' })).toBeNull()
    expect(cleanShare({ kind: 'goal', method: 'carrier pigeon' })).toBeNull()
    expect(cleanShare(undefined)).toBeNull()
  })
  it('accepts known visits and turns an unknown source into direct', () => {
    expect(cleanVisit({ kind: 'site', source: 'discord' })).toEqual({ kind: 'site', source: 'discord' })
    expect(cleanVisit({ kind: 'goal', source: 'weird' })).toEqual({ kind: 'goal', source: 'direct' })
    expect(cleanVisit({ kind: 'bogus' })).toBeNull()
  })
})

describe('what was shared', () => {
  it('cleans an item to one short line, or nothing', () => {
    expect(cleanItem('  The   Skilling\nClan ')).toBe('The Skilling Clan')
    expect(cleanItem('a'.repeat(200))).toHaveLength(80)
    expect(cleanItem('\u0000\u0007')).toBe('')
    expect(cleanItem(42)).toBe('')
    expect(cleanItem(undefined)).toBe('')
  })
  it('keeps the item on a share or visit, and drops it when empty', () => {
    expect(cleanShare({ kind: 'wrapped', method: 'image', item: 'zezima' })).toEqual({ kind: 'wrapped', method: 'image', item: 'zezima' })
    expect(cleanVisit({ kind: 'wrapped', source: 'discord', item: 'zezima' })).toEqual({ kind: 'wrapped', source: 'discord', item: 'zezima' })
    expect(cleanShare({ kind: 'weekly_card', method: 'link', item: 'zezima' })).toEqual({ kind: 'weekly_card', method: 'link', item: 'zezima' })
    expect(cleanShare({ kind: 'weekly_card', method: 'link', item: '  ' })).toEqual({ kind: 'weekly_card', method: 'link' })
    expect(cleanVisit({ kind: 'record', source: 'x', item: 'zezima · biggest-day' })).toEqual({ kind: 'record', source: 'x', item: 'zezima · biggest-day' })
    // A site visit's item is only ever the referring site's host name, never a player or anything with spaces.
    expect(cleanVisit({ kind: 'site', source: 'x', item: 'zezima the great' })).toEqual({ kind: 'site', source: 'x' })
  })
  it('lists the busiest items with their shares and visits together', () => {
    const rows = [
      { type: 'share', kind: 'weekly_card', item: 'zezima', n: 2 },
      { type: 'visit', kind: 'weekly_card', item: 'zezima', n: 5 },
      { type: 'share', kind: 'clan', item: 'The Skilling Clan', n: 3 },
      { type: 'share', kind: 'weekly_card', item: 'lynx', n: 1 },
      { type: 'share', kind: 'nonsense', item: 'ignored', n: 9 },
    ]
    expect(summarizeItems(rows).map(({ kind, label, item, player, shares, visits }) => ({ kind, label, item, player, shares, visits }))).toEqual([
      { kind: 'weekly_card', label: 'Weekly card', item: 'zezima', player: 'zezima', shares: 2, visits: 5 },
      { kind: 'clan', label: 'Clan invite', item: 'The Skilling Clan', player: '', shares: 3, visits: 0 },
      { kind: 'weekly_card', label: 'Weekly card', item: 'lynx', player: 'lynx', shares: 1, visits: 0 },
    ])
    expect(summarizeItems(rows, 1)).toHaveLength(1)
  })
})

describe('how links were shared and where their visitors came from', () => {
  const rows = [
    { type: 'share', kind: 'wrapped', item: 'zezima', n: 3 },
    { type: 'visit', kind: 'wrapped', item: 'zezima', n: 7 },
    { type: 'share', kind: 'record', item: 'Zezima · biggest-day', n: 1 },
    { type: 'visit', kind: 'record', item: 'Zezima · biggest-day', n: 2 },
    { type: 'visit', kind: 'wrapped', item: 'lynx', n: 1 },
  ]
  const detail = [
    { type: 'share', kind: 'wrapped', item: 'zezima', detail: 'link', n: 2 },
    { type: 'share', kind: 'wrapped', item: 'zezima', detail: 'social', n: 1 },
    { type: 'visit', kind: 'wrapped', item: 'zezima', detail: 'discord', n: 5 },
    { type: 'visit', kind: 'wrapped', item: 'zezima', detail: 'direct', n: 2 },
    { type: 'visit', kind: 'record', item: 'Zezima · biggest-day', detail: 'x', n: 2 },
  ]
  it('names the player in a link, only for the kinds that have one', () => {
    expect(playerOf('wrapped', 'zezima')).toBe('zezima')
    expect(playerOf('record', 'Zezima · biggest-day')).toBe('Zezima')
    expect(playerOf('clan', 'The Skilling Clan')).toBe('')
  })
  it('adds the way each item was shared and where its visitors came from', () => {
    const [top] = summarizeItems(rows, 40, detail)
    expect(top).toMatchObject({ item: 'zezima', visits: 7, methods: { link: 2, image: 0, social: 1 } })
    expect(top.sources.map((s) => [s.source, s.visits])).toEqual([['discord', 5], ['direct', 2]])
  })
  it('rolls everything that names a player up into one line, busiest first', () => {
    const [first, second] = summarizePlayers(rows, detail)
    expect(first).toMatchObject({ shares: 4, visits: 9 })
    expect(first.player.toLowerCase()).toBe('zezima')
    expect(first.kinds.map((k) => [k.kind, k.shares, k.visits])).toEqual([['wrapped', 3, 7], ['record', 1, 2]])
    expect(first.sources.map((s) => s.source)).toEqual(['discord', 'x', 'direct'])
    expect(second).toMatchObject({ player: 'lynx', visits: 1 })
  })
})

describe('playersByPeriod', () => {
  const rows = [
    { ago: 0, type: 'visit', kind: 'wrapped', item: 'lynx', n: 3 },
    { ago: 0, type: 'visit', kind: 'record', item: 'Zezima · biggest-day', n: 1 },
    { ago: 1, type: 'visit', kind: 'wrapped', item: 'zezima', n: 6 },
    { ago: 5, type: 'visit', kind: 'wrapped', item: 'lynx', n: 4 },
    { ago: 5, type: 'share', kind: 'clan', item: 'The Skilling Clan', n: 9 },
  ]
  const detail = [{ ago: 0, type: 'visit', kind: 'wrapped', item: 'lynx', detail: 'discord', n: 3 }, { ago: 5, type: 'visit', kind: 'wrapped', item: 'lynx', detail: 'x', n: 4 }]
  const out = playersByPeriod(rows, detail)
  it('ranks each day and the week on their own, leaving out what names no player', () => {
    expect(out.today.map((p) => [p.player, p.visits])).toEqual([['lynx', 3], ['Zezima', 1]])
    expect(out.yesterday.map((p) => [p.player, p.visits])).toEqual([['zezima', 6]])
    expect(out.week.map((p) => [p.player, p.visits])).toEqual([['lynx', 7], ['Zezima', 7]])
  })
  it("keeps each period's own sources", () => {
    expect(out.today[0].sources.map((s) => s.source)).toEqual(['discord'])
    expect(out.week.find((p) => p.player === 'lynx').sources.map((s) => s.source).sort()).toEqual(['discord', 'x'])
  })
})

describe('summarizeSignups', () => {
  const rows = [
    { kind: 'wrapped', item: 'lynx', claimStarted: true, claimed: true },
    { kind: 'record', item: 'Lynx · biggest-day', claimStarted: true, claimed: false },
    { kind: 'weekly_card', item: 'zezima', claimStarted: false, claimed: false },
    { kind: 'clan', item: 'The Skilling Clan', claimStarted: false, claimed: false },
    { kind: null, item: null, claimStarted: true, claimed: true },
  ]
  const out = summarizeSignups(rows)
  it('counts the accounts, those that came through a shared link, and how far they got', () => {
    expect(out).toMatchObject({ accounts: 5, fromShares: 4, started: 2, claimed: 1 })
  })
  it('groups links that name a player by the player, the rest by kind, claims first', () => {
    expect(out.lines.map((l) => [l.name, l.signups, l.started, l.claimed])).toEqual([['lynx', 2, 2, 1], ['Clan invite', 1, 0, 0], ['zezima', 1, 0, 0]])
  })
  it('says what was opened for each: the kind of link, with the record or skill, or the clan or plan', () => {
    const lynx = out.lines.find((l) => l.name === 'lynx')
    expect(lynx.shared.map((w) => [w.label, w.detail, w.signups, w.claimed])).toEqual([['Wrapped', '', 1, 1], ['Record', 'biggest-day', 1, 0]])
    expect(out.lines.find((l) => l.kind === 'clan').shared.map((w) => [w.label, w.detail])).toEqual([['Clan invite', 'The Skilling Clan']])
  })
  it('says where each came from and how the opened links had been shared', () => {
    const withSource = summarizeSignups(
      [{ kind: 'wrapped', item: 'lynx', source: 'discord', claimed: true }, { kind: 'wrapped', item: 'lynx', source: 'discord' }, { kind: 'wrapped', item: 'lynx', source: 'x' }, { kind: 'wrapped', item: 'lynx' }],
      [{ kind: 'wrapped', item: 'Lynx', detail: 'link', n: 3 }, { kind: 'wrapped', item: 'Lynx', detail: 'social', n: 1 }, { kind: 'wrapped', item: 'other', detail: 'image', n: 9 }],
    )
    const [lynx] = withSource.lines
    expect(lynx.sources.map((s) => [s.label, s.signups])).toEqual([['Discord', 2], ['X / Twitter', 1]])
    expect(lynx.shared[0].methods).toEqual({ link: 3, image: 0, social: 1 })
  })
  it('is empty with nothing', () => {
    expect(summarizeSignups([])).toMatchObject({ accounts: 0, fromShares: 0, lines: [] })
  })
})

describe('summarize', () => {
  const rows = [
    { day: '2026-11-13', type: 'share', kind: 'record', detail: 'link', n: 3 },
    { day: '2026-11-14', type: 'share', kind: 'record', detail: 'image', n: 2 },
    { day: '2026-11-14', type: 'share', kind: 'plan', detail: 'social', n: 1 },
    { day: '2026-11-14', type: 'visit', kind: 'record', detail: 'discord', n: 4 },
    { day: '2026-11-14', type: 'visit', kind: 'plan', detail: 'direct', n: 1 },
    { day: '2026-11-14', type: 'visit', kind: 'site', detail: 'google', n: 40 },
  ]
  const out = summarize(rows, 3, '2026-11-14')
  it('totals shares by method and visits by kind', () => {
    expect(out.totals).toEqual({ shares: 6, link: 3, image: 2, social: 1, visits: 5, siteVisits: 40 })
  })
  it('keeps site visits out of the shared-link visits', () => {
    expect(out.sources).toEqual([
      { source: 'discord', label: 'Discord', visits: 4 },
      { source: 'direct', label: 'Direct or app', visits: 1 },
    ])
  })
  it('lists the busiest kind first with its own numbers', () => {
    expect(out.byKind[0]).toMatchObject({ kind: 'record', shares: 5, link: 3, image: 2, visits: 4 })
  })
  it('gives one point per day for the whole window, empty days included', () => {
    expect(out.daily.map((d) => d.day)).toEqual(['2026-11-12', '2026-11-13', '2026-11-14'])
    expect(out.daily.map((d) => [d.shares, d.visits])).toEqual([[0, 0], [3, 0], [3, 5]])
  })
})

describe('where site visitors came from', () => {
  it('keeps the referring site only for a site visit that came from somewhere, and only as a plain host name', () => {
    expect(cleanVisit({ kind: 'site', source: 'facebook', item: 'L.Facebook.com' })).toEqual({ kind: 'site', source: 'facebook', item: 'l.facebook.com' })
    expect(cleanVisit({ kind: 'site', source: 'direct', item: 'example.org' })).toEqual({ kind: 'site', source: 'direct' })
    expect(cleanVisit({ kind: 'site', source: 'other', item: 'https://example.org/path?a=b' })).toEqual({ kind: 'site', source: 'other' })
    expect(cleanVisit({ kind: 'site', source: 'instagram' })).toEqual({ kind: 'site', source: 'instagram' })
    expect(cleanVisit({ kind: 'site', source: 'youtube' }).source).toBe('youtube')
  })
  it('cleans a host name', () => {
    expect(cleanHost(' Old.Reddit.com ')).toBe('old.reddit.com')
    expect(cleanHost('a b.com')).toBe('')
    expect(cleanHost('x@y.com')).toBe('')
    expect(cleanHost('')).toBe('')
    expect(cleanHost(5)).toBe('')
    expect(cleanHost('a'.repeat(100))).toBe('')
  })

  const rows = [
    { day: '2026-11-24', detail: 'direct', n: 10 },
    { day: '2026-11-24', detail: 'facebook', n: 6 },
    { day: '2026-11-25', detail: 'direct', n: 8 },
    { day: '2026-11-25', detail: 'google', n: 4 },
    { day: '2026-11-25', detail: 'facebook', n: 2 },
    { day: '2026-11-25', detail: 'made-up', n: 3 },
    { day: '2026-11-01', detail: 'reddit', n: 99 },
  ]
  const sites = [{ item: 'l.facebook.com', n: 5 }, { item: 'm.facebook.com', n: 3 }, { item: 'bad host', n: 9 }]

  it('totals, splits direct from other sites, ranks the sources and gives each its share', () => {
    const t = summarizeTraffic(rows, sites, 2, '2026-11-25', 12)
    // The 99 reddit visits are outside the two days of rows only because the caller never selects them; here every row passed counts.
    expect(t.total).toBe(10 + 6 + 8 + 4 + 2 + 3 + 99)
    const small = summarizeTraffic(rows.slice(0, 6), sites, 2, '2026-11-25', 12)
    expect(small).toMatchObject({ days: 2, total: 33, previous: 12, direct: 21, referred: 12 })
    expect(small.sources.map((s) => [s.source, s.visits])).toEqual([['direct', 21], ['facebook', 8], ['google', 4]])
    expect(small.sources[0].pct).toBe(63.6)
    expect(small.sources.map((s) => s.label)).toEqual(['Direct or app', 'Facebook', 'Google'])
  })
  it('counts an unknown source as direct and drops invalid referring sites', () => {
    const small = summarizeTraffic(rows.slice(0, 6), sites, 2, '2026-11-25')
    expect(small.sites).toEqual([{ site: 'l.facebook.com', visits: 5 }, { site: 'm.facebook.com', visits: 3 }])
  })
  it('gives one point per day, ending today, with how many came from other sites', () => {
    const small = summarizeTraffic(rows.slice(0, 6), sites, 2, '2026-11-25')
    expect(small.daily).toEqual([
      { day: '2026-11-24', total: 16, referred: 6 },
      { day: '2026-11-25', total: 17, referred: 6 },
    ])
  })
  it('is all zero with nothing recorded', () => {
    expect(summarizeTraffic([], [], 7, '2026-11-25')).toMatchObject({ total: 0, direct: 0, referred: 0, sources: [], sites: [] })
  })
})

describe('the newer kinds of share', () => {
  it('are accepted, and name a player where the link does', () => {
    for (const kind of ['level99', 'milestone', 'top_gainer', 'competition', 'pace', 'route']) expect(cleanShare({ kind, method: 'link' })).toEqual({ kind, method: 'link' })
    expect(cleanVisit({ kind: 'level99', source: 'discord', item: 'zezima' })).toEqual({ kind: 'level99', source: 'discord', item: 'zezima' })
    expect(playerOf('level99', 'zezima')).toBe('zezima')
    expect(playerOf('milestone', 'zezima')).toBe('zezima')
    expect(playerOf('top_gainer', 'zezima')).toBe('zezima')
    expect(playerOf('competition', 'Skill of the week')).toBe('')
  })
})

describe('link tags', () => {
  it('counts any utm_source, cleaned, and lists them with the visits', () => {
    expect(cleanVisit({ kind: 'utm', source: 'chatgpt', item: 'ChatGPT.com' })).toEqual({ kind: 'utm', source: 'chatgpt', item: 'chatgpt.com' })
    expect(cleanVisit({ kind: 'utm', source: 'other', item: '  ' })).toBeNull()
    const out = summarizeTraffic([], [], 7, '2026-12-13', 0, [{ item: 'chatgpt.com', n: 3 }, { item: 'newsletter', n: 5 }])
    expect(out.tags).toEqual([{ tag: 'newsletter', visits: 5 }, { tag: 'chatgpt.com', visits: 3 }])
  })
})

describe('friend invite links, person by person', () => {
  const items = [
    { type: 'share', kind: 'invite', item: 'Mira', n: 3 },
    { type: 'visit', kind: 'invite', item: 'mira', n: 6 },
    { type: 'visit', kind: 'invite', item: 'zezima', n: 4 },
    { type: 'share', kind: 'record', item: 'mira', n: 9 },
  ]
  it('adds each person\'s shares and opens (ignoring other kinds of link) and their exact sign-ups and claims', () => {
    const out = summarizeInvites(items, [{ signups: 2, claimed: 1, names: [{ u: 'mira', d: 'Mira' }] }])
    expect(out.people).toEqual([
      { player: 'Mira', shares: 3, visits: 6, signups: 2, claimed: 1 },
      { player: 'zezima', shares: 0, visits: 4, signups: 0, claimed: 0 },
    ])
    expect(out.totals).toEqual({ people: 2, shares: 3, visits: 10, signups: 2, claimed: 1 })
  })
  it('puts an account that owns several profiles under the one whose link was opened, else its first', () => {
    const own = [{ u: 'old main', d: 'Old Main' }, { u: 'zezima', d: 'Zezima' }]
    expect(summarizeInvites(items, [{ signups: 1, claimed: 1, names: own }]).people.find((p) => p.signups).player).toBe('Zezima')
    expect(summarizeInvites([], [{ signups: 1, claimed: 0, names: own }]).people[0].player).toBe('Old Main')
  })
  it('lists the most claimed first and is empty when nothing happened', () => {
    const out = summarizeInvites(items, [{ signups: 1, claimed: 1, names: [{ u: 'zezima', d: 'Zezima' }] }])
    expect(out.people[0].player).toBe('Zezima')
    expect(summarizeInvites()).toEqual({ totals: { people: 0, shares: 0, visits: 0, signups: 0, claimed: 0 }, people: [] })
  })
})
