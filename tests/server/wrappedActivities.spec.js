// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest'
import { isBoss, wrappedActivities } from '../../server/src/utils/wrappedActivities.js'
import { computeWrapped, wrappedSlides } from '../../server/src/utils/wrapped.js'
import { renderWrappedCardPng } from '../../server/src/services/cardImage.service.js'
import { isBoss as siteIsBoss } from '../../src/utils/hiscoreActivities.js'

const reading = (day, activities) => ({ capturedAt: `${day}T17:00:00Z`, activities })
const START = reading('2026-12-02', { Zulrah: [100, 500], Vorkath: [40, 900], 'Clue Scrolls (all)': [30, 1000], 'Clue Scrolls (hard)': [10, 800], 'Collections Logged': [200, 5], 'League Points': [900, 3] })
const NOW_READING = reading('2026-12-20', {
  Zulrah: [160, 400],
  Vorkath: [40, 900],
  'Chambers of Xeric': [5, 9000],
  'Clue Scrolls (all)': [34, 900],
  'Clue Scrolls (hard)': [12, 700],
  'Collections Logged': [210, 4],
  'League Points': [950, 3],
})

describe('wrappedActivities', () => {
  it('shows the all time totals and says what day the gains are counted from', () => {
    const a = wrappedActivities({ base: START, latest: NOW_READING, fromStart: false })
    expect(a.since).toBe('2026-12-02')
    expect(a.bosses).toMatchObject({ headline: 205, unit: 'boss kills, all time', line: 'across 3 bosses', note: '+60 since Dec 2' })
    expect(a.bosses.rows[0]).toEqual({ name: 'Zulrah', label: 'Zulrah', value: '160', change: '+60' })
    // A boss that was not on the hiscores at the start is listed, but its kills are not counted as gained.
    expect(a.bosses.rows.find((r) => r.name === 'Chambers of Xeric').change).toBeNull()
    expect(a.extras).toMatchObject({ kicker: 'Clues and more', headline: 34, unit: 'clue scrolls, all time', note: '+4 since Dec 2' })
    expect(a.extras.tiles).toEqual([{ label: 'Hard', value: '12', change: '+2' }])
    expect(a.extras.rows).toEqual([{ name: 'Collections Logged', label: 'Collections Logged', value: '210', change: '+10' }])
  })
  it("leads with the year's gains when there is a reading from before the year", () => {
    const a = wrappedActivities({ base: START, latest: NOW_READING, fromStart: true })
    expect(a.since).toBeNull()
    expect(a.bosses).toMatchObject({ headline: 60, unit: 'boss kills this year', line: '1 boss hunted', note: '205 all time' })
    expect(a.bosses.rows).toEqual([{ name: 'Zulrah', label: 'Zulrah', value: '+60', change: null }])
    expect(a.extras).toMatchObject({ headline: 4, unit: 'clue scrolls this year', note: '34 all time' })
    expect(a.extras.tiles).toEqual([{ label: 'Hard', value: '+2', change: null }])
  })
  it('makes no claim about gains when nothing changed', () => {
    const a = wrappedActivities({ base: START, latest: START, fromStart: false })
    expect(a.bosses.note).toBeNull()
    expect(a.bosses.rows.every((r) => r.change === null)).toBe(true)
    expect(a.extras.note).toBeNull()
  })
  it('dates a gain even on a slide with no clue scrolls', () => {
    const a = wrappedActivities({ base: reading('2026-12-01', { 'Collections Logged': [7, null] }), latest: reading('2026-12-03', { 'Collections Logged': [11, null] }), fromStart: false })
    expect(a.extras.note).toBe('Gains counted since Dec 1')
    expect(a.extras.rows[0].change).toBe('+4')
  })
  it('only has what the player has', () => {
    const minigames = reading('2026-12-02', { 'PvP Arena - Rank': [2500, null] })
    const a = wrappedActivities({ base: minigames, latest: minigames, fromStart: false })
    expect(a.bosses).toBeNull()
    expect(a.extras).toMatchObject({ kicker: 'Minigames and more', short: 'Minigames', headline: null, tiles: [] })
    expect(a.extras.rows[0]).toMatchObject({ label: 'PvP Arena', value: '2,500' })
    expect(wrappedActivities({ base: null, latest: null, fromStart: false })).toBeNull()
    const points = reading('2026-12-02', { 'League Points': [10, 1] })
    expect(wrappedActivities({ base: points, latest: points, fromStart: false })).toBeNull()
  })
  it('sorts bosses from the rest the same way the profile does', () => {
    const names = ['Zulrah', 'Barrows Chests', 'Clue Scrolls (elite)', 'Collections Logged', 'Rifts closed', 'Soul Wars Zeal', 'Colosseum Glory', 'LMS - Rank', 'PvP Arena - Rank', 'Bounty Hunter - Hunter', 'Bounty Hunter - Rogue', 'Bounty Hunter (Legacy) - Hunter', 'Bounty Hunter (Legacy) - Rogue', 'League Points', 'Deadman Points', 'Grid Points']
    for (const n of names) expect([n, isBoss(n)]).toEqual([n, siteIsBoss(n)])
  })
})

describe('the Wrapped story with these scores', () => {
  const snap = (day, xp) => ({ capturedAt: `${day}T17:00:00Z`, overallXp: xp, overallLevel: 100, skills: { Mining: { xp, level: 40 } } })
  const w = computeWrapped([snap('2026-01-02', 1000), snap('2026-01-03', 2000), snap('2026-01-04', 3000), snap('2026-01-05', 4000)], { year: 2026, now: Date.parse('2026-12-02T17:00:00Z') })
  const activities = wrappedActivities({ base: START, latest: NOW_READING, fromStart: false })

  it('adds a slide for each that has something, before the last one', () => {
    expect(wrappedSlides({ ...w, activities }).slice(-3)).toEqual(['bosses', 'extras', 'persona'])
    expect(wrappedSlides({ ...w, activities: null })).not.toContain('bosses')
    expect(wrappedSlides({ ...w, activities: { bosses: null, extras: activities.extras } })).not.toContain('bosses')
  })

  afterEach(() => vi.unstubAllGlobals())
  it('draws both pictures in the story shape, even when the hiscores pictures cannot be had', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const data = { ...w, activities, username: 'tester', displayName: 'Tester' }
    data.slides = wrappedSlides(data)
    for (const slide of ['bosses', 'extras']) {
      const png = await renderWrappedCardPng(data, slide)
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1755])
    }
  }, 30_000)
})
