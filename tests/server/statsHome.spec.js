import { describe, expect, it } from 'vitest'
import { SHARE_EVENT_KINDS, featuresOf, summarizeHome, summarizeSharers, summarizeVisitors } from '../../server/src/utils/statsHome.js'
import { shareFromEvent } from '@/utils/shareEvents'

const today = '2026-12-14'
const at = (day, time = '12:00:00') => `${day}T${time}Z`
const person = (pk, firstDay, days, extra = {}) => ({ pk, firstDay, days, interacted: true, first: at(firstDay), last: at(today), ...extra })

describe('the front of the statistics page', () => {
  it('counts who was here today and this week, and how many had been before', () => {
    const out = summarizeHome({
      people: [person('a:1', '2026-11-01', 9), person('v:new', today, 1), person('v:old', '2026-12-10', 2)],
      recent: [{ pk: 'a:1', day: today }, { pk: 'v:new', day: today }, { pk: 'v:old', day: '2026-12-10' }, { pk: 'v:old', day: '2026-12-13' }],
      today,
      now: Date.parse(at(today, '12:01:00')),
    })
    expect(out.today).toMatchObject({ people: 2, returning: 1, fresh: 1, signedIn: 1 })
    expect(out.week).toMatchObject({ people: 3, returning: 2, fresh: 1 })
    expect(out.yesterday.people).toBe(1)
    expect(out.daily.at(-1)).toEqual({ day: today, people: 2, returning: 1 })
    expect(out.daily.find((d) => d.day === '2026-12-10')).toEqual({ day: '2026-12-10', people: 1, returning: 0 })
  })

  it('measures the stretch before only as far as this time of day, with what was known by then', () => {
    const out = summarizeHome({
      // v:late came twice in all, but the second time was today: yesterday they were new.
      people: [person('v:late', '2026-12-13', 2), person('v:early', '2026-12-13', 1), person('v:week', '2026-12-07', 1), person('v:older', '2026-12-05', 1)],
      recent: [
        { pk: 'v:early', day: '2026-12-13', byNow: true },
        { pk: 'v:late', day: '2026-12-13', byNow: false },
        { pk: 'v:late', day: today, byNow: true },
        { pk: 'v:week', day: '2026-12-07', byNow: false },
        { pk: 'v:older', day: '2026-12-05', byNow: false },
      ],
      today,
    })
    expect(out.yesterday).toMatchObject({ people: 2, returning: 0, fresh: 2 })
    expect(out.yesterdayByNow).toMatchObject({ people: 1, fresh: 1 })
    expect(out.weekBeforeByNow.people).toBe(1)
  })

  it('leaves out a browser that only opened a page and left', () => {
    const scanner = person('v:bot', today, 1, { interacted: false, first: at(today), last: at(today) })
    const out = summarizeHome({ people: [scanner], recent: [{ pk: 'v:bot', day: today }], today, shipAt: at('2026-10-01') })
    expect(out.today).toMatchObject({ people: 0, leftAtOnce: 1 })
  })

  it('ranks features and says which first visits lead to a second one', () => {
    const people = []
    const uses = []
    // Twenty first-time visitors on an earlier day: the ten who used the planner mostly came back, the others did not.
    for (let i = 0; i < 20; i++) {
      const planner = i < 10
      people.push(person(`v:${i}`, '2026-12-01', planner && i < 6 ? 3 : 1))
      uses.push({ pk: `v:${i}`, name: 'spa_page_view', area: planner ? 'planner' : 'items', lastDay: planner ? today : '2026-12-01', onFirstDay: true })
    }
    const out = summarizeHome({ people, uses, today })
    expect(out.retention).toEqual({ of: 20, back: 6, pct: 30 })
    expect(out.features[0]).toMatchObject({ key: 'planner', today: 10, week: 10, all: 10, pct: 60, enough: true })
    expect(out.features[1]).toMatchObject({ key: 'prices', today: 0, week: 0, all: 10, pct: 0 })
  })

  it('knows which feature a step belongs to', () => {
    expect(featuresOf('spa_page_view', 'items')).toEqual(['prices'])
    expect(featuresOf('planner_goal_added')).toEqual(['planner'])
    expect(featuresOf('plan_share')).toEqual(['sharing'])
    expect(featuresOf('spa_page_view', 'login')).toEqual([])
  })

  it('says what each visitor looked at and did, newest visitor first', () => {
    const row = (pk, name, area, about, n, time) => ({ pk, name, area, about, n, first: at(today, time), last: at(today, time) })
    const out = summarizeVisitors({
      rows: [
        row('v:1', 'spa_page_view', 'planner', null, 3, '09:00:00'),
        row('v:1', 'player_search', '', 'Zezima', 2, '09:05:00'),
        row('v:1', 'page_interacted', '', null, 1, '09:05:00'),
        row('a:2', 'spa_page_view', '', null, 1, '10:00:00'),
      ],
      history: [{ pk: 'v:1', days: 4, firstDay: '2026-12-01' }],
      arrivals: [{ pk: 'v:1', source: 'reddit' }],
      today,
    })
    expect(out.visitors.map((v) => v.key)).toEqual(['a:2', 'v:1'])
    // Nothing is said about time on a page without dwell figures, and the latest thing done is the search.
    expect(out.visitors[1]).toMatchObject({ time: [], activeSecs: 0, lastArea: 'planner', latest: { key: 'search', label: 'Looked up a player', about: ['Zezima'] } })
    expect(out.visitors[1]).toMatchObject({ returning: true, daysEver: 4, pages: 3, events: 5, source: 'Reddit', areas: [{ area: 'planner', n: 3 }], did: [{ key: 'search', label: 'Looked up a player', n: 2, about: ['Zezima'] }] })
    expect(out.visitors[0]).toMatchObject({ returning: false, fresh: true, areas: [{ area: 'home', n: 1 }] })
  })

  it('adds where each stayed longest, how long in all, and the newest thing they did', () => {
    const row = (name, area, about, time) => ({ pk: 'v:1', name, area, about, n: 1, first: at(today, time), last: at(today, time) })
    const out = summarizeVisitors({
      rows: [row('spa_page_view', 'planner', null, '09:00:00'), row('player_search', '', 'Zezima', '09:05:00'), row('spa_page_view', 'items', null, '09:10:00'), row('plan_share', '', null, '09:07:00'), row('page_interacted', '', null, '09:10:00')],
      dwell: [{ pk: 'v:1', area: 'planner', secs: 300 }, { pk: 'v:1', area: 'items', secs: 40 }, { pk: 'v:1', area: 'player', secs: 120 }, { pk: 'v:1', area: 'clans', secs: 10 }, { pk: 'v:1', area: 'home', secs: 0 }],
      today,
    })
    expect(out.visitors[0].time).toEqual([{ area: 'planner', secs: 300 }, { area: 'player', secs: 120 }, { area: 'items', secs: 40 }])
    expect(out.visitors[0].activeSecs).toBe(470)
    expect(out.visitors[0].lastArea).toBe('items')
    expect(out.visitors[0].latest).toMatchObject({ key: 'share' })
  })

  it('ranks who shares the most, with what they shared', () => {
    const out = summarizeSharers([
      { pk: 'v:1', name: 'goal_share', item: 'Zezima', n: 2 },
      { pk: 'v:1', name: 'calc_share', item: 'Attack', n: 1 },
      { pk: 'a:2', name: 'share_card', item: 'Lynx', n: 5 },
      { pk: 'a:2', name: 'player_search', item: 'x', n: 50 },
    ])
    expect(out).toEqual([
      { key: 'a:2', shares: 5, things: [{ kind: 'Weekly card', item: 'Lynx', n: 5 }] },
      { key: 'v:1', shares: 3, things: [{ kind: 'Goal', item: 'Zezima', n: 2 }, { kind: 'Calculator', item: 'Attack', n: 1 }] },
    ])
  })

  it('counts the same events as shares as the site does', () => {
    for (const [name, kind] of Object.entries(SHARE_EVENT_KINDS)) expect(shareFromEvent(name, { method: 'copy_link' })?.kind, name).toBe(kind)
  })
})
