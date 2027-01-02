import { describe, expect, it } from 'vitest'
import { LIST_DAYS, isOpen, nextUp, rsvpText, whenText, whoText, blankForm, bodyFromForm, dayKey, formFromEvent, fromLocalInput, itemDetails, itemsByDay, monthGrid, rangeTitle, toLocalInput, weekDays, weekStart } from '@/utils/clanCalendar'

describe('the month grid', () => {
  it('starts on a Sunday and fills whole weeks', () => {
    // February 2027 starts on a Monday and has 28 days: five weeks, from Sunday 31 January.
    const g = monthGrid(2027, 1)
    expect(g.cells).toHaveLength(35)
    expect(g.cells[0].key).toBe('2027-01-31')
    expect(g.cells[0].date.getDay()).toBe(0)
    expect(g.cells[0].inMonth).toBe(false)
    expect(g.cells[1]).toMatchObject({ key: '2027-02-01', day: 1, inMonth: true })
    expect(g.cells.at(-1).key).toBe('2027-03-06')
    expect(dayKey(g.end)).toBe('2027-03-07')
  })
  it('needs six weeks when a long month starts late', () => {
    // May 2027 starts on a Saturday and has 31 days.
    expect(monthGrid(2027, 4).cells).toHaveLength(42)
  })
  it('counts only the days of the month as in the month', () => {
    expect(monthGrid(2027, 1).cells.filter((c) => c.inMonth)).toHaveLength(28)
  })
})

describe('what is on each day', () => {
  const window = monthGrid(2027, 1)
  const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString()
  const events = [
    { id: 1, title: 'Late', kind: 'social', startsAt: at(2027, 2, 5, 21) },
    { id: 2, title: 'Early', kind: 'mass', startsAt: at(2027, 2, 5, 9), endsAt: at(2027, 2, 5, 10), repeats: true },
  ]
  const races = [{ kind: 'competition', id: 9, title: 'Mining race', status: 'running', startsAt: at(2027, 2, 3, 0), endsAt: at(2027, 2, 10, 0), url: '/competitions/9' }]
  it('puts each item on its day, earliest first', () => {
    const days = itemsByDay(events, races, window)
    expect(days.get('2027-02-05').map((i) => i.title)).toEqual(['Early', 'Late'])
    expect(days.get('2027-02-05')[0]).toMatchObject({ type: 'event', repeats: true })
  })
  it('shows a competition on the day it starts and the day it ends', () => {
    const days = itemsByDay(events, races, window)
    expect(days.get('2027-02-03')[0]).toMatchObject({ type: 'race', label: 'starts', url: '/competitions/9' })
    expect(days.get('2027-02-10')[0]).toMatchObject({ type: 'race', label: 'ends' })
    expect(days.has('2027-02-06')).toBe(false)
  })
  it('leaves out what falls outside the days drawn', () => {
    expect(itemsByDay([{ id: 3, title: 'Far', kind: 'event', startsAt: at(2027, 4, 1) }], [], window).size).toBe(0)
  })
})

describe('the event form', () => {
  it('starts tomorrow at seven in the evening with a reminder', () => {
    const f = blankForm(new Date(2027, 0, 1, 10, 30))
    expect(f).toMatchObject({ id: null, title: '', kind: 'event', startsAt: '2027-01-02T19:00', repeatEvery: 0, remindMinutes: 60 })
  })
  it('round-trips a time through the date box', () => {
    const iso = new Date(2027, 1, 4, 19, 5).toISOString()
    expect(toLocalInput(iso)).toBe('2027-02-04T19:05')
    expect(fromLocalInput('2027-02-04T19:05')).toBe(iso)
    expect(fromLocalInput('')).toBe('')
    expect(fromLocalInput('nonsense')).toBe('')
  })
  it('sends what was typed, tidied, in the reader\'s time zone', () => {
    const body = bodyFromForm({ ...blankForm(new Date(2027, 0, 1)), title: '  Nex mass ', location: ' World 330 ', description: ' Bring food ', repeatEvery: 1, repeatUntil: '2027-06-30', endsAt: '2027-01-02T21:00' })
    expect(body).toMatchObject({ title: 'Nex mass', location: 'World 330', description: 'Bring food', repeatEvery: 1, remindMinutes: 60 })
    expect(body.startsAt).toBe(new Date(2027, 0, 2, 19).toISOString())
    expect(body.endsAt).toBe(new Date(2027, 0, 2, 21).toISOString())
    expect(body.repeatUntil).toBe(new Date(2027, 5, 30, 23, 59).toISOString())
    expect(typeof body.tz).toBe('string')
  })
  it('drops the last date and the end when they do not apply', () => {
    const body = bodyFromForm({ ...blankForm(new Date(2027, 0, 1)), title: 'x', repeatEvery: 0, repeatUntil: '2027-06-30', endsAt: '' })
    expect(body.repeatUntil).toBeNull()
    expect(body.endsAt).toBeNull()
  })
  it('shows a repeating event by its first time, with its length kept', () => {
    const first = new Date(2027, 1, 5, 19).toISOString()
    const later = new Date(2027, 1, 19, 19).toISOString()
    const f = formFromEvent({ id: 4, title: 'BOTW', kind: 'contest', startsAt: later, endsAt: new Date(2027, 1, 19, 21).toISOString(), firstStartsAt: first, repeatEvery: 2, repeatUntil: new Date(2027, 5, 1, 23, 59).toISOString(), remindMinutes: 30, location: '', description: '' })
    expect(f).toMatchObject({ id: 4, startsAt: '2027-02-05T19:00', endsAt: '2027-02-05T21:00', repeatEvery: 2, repeatUntil: '2027-06-01', remindMinutes: 30 })
  })
})

describe('the hover card', () => {
  const at = new Date(2027, 1, 5, 13).getTime()
  const event = { type: 'event', title: 'Boss of the Week', at, endsAt: at + 3_600_000, kind: 'contest', repeats: true, location: 'Clan chat', description: 'New boss every week.', raw: { repeatEvery: 2, repeatUntil: new Date(2027, 5, 1).toISOString(), remindMinutes: 60 } }
  it('gives an event its kind, when, how it repeats, where, the Discord reminder and its notes', () => {
    const d = itemDetails(event)
    expect(d).toMatchObject({ title: 'Boss of the Week', tag: 'Contest', kind: 'contest', notes: 'New boss every week.' })
    const rows = Object.fromEntries(d.rows)
    expect(rows.When).toMatch(/^Friday, February 5, .* to /)
    expect(rows.Repeats).toMatch(/^Every 2 weeks until .*2027$/)
    expect(rows.Where).toBe('Clan chat')
    expect(rows['Discord reminder']).toBe('1 hour before')
  })
  it('leaves out what an event does not have', () => {
    const d = itemDetails({ type: 'event', title: 'Mass', at, kind: 'mass', repeats: false, location: '', description: '', raw: { remindMinutes: 0 } })
    expect(d.rows.map(([label]) => label)).toEqual(['When'])
    expect(d.notes).toBe('')
  })
  it('tells a competition or bingo when it starts or ends and how it stands', () => {
    const d = itemDetails({ type: 'race', kind: 'competition', title: 'Mining race', label: 'ends', status: 'running', at })
    expect(d).toMatchObject({ tag: 'Competition', kind: 'race' })
    expect(Object.fromEntries(d.rows)).toMatchObject({ Status: 'On now' })
    expect(d.rows[0][0]).toBe('Ends')
    expect(itemDetails({ type: 'race', kind: 'bingo', title: 'B', label: 'starts', status: 'scheduled', at }).tag).toBe('Bingo')
  })
})

describe('weeks and stretches of days', () => {
  it('starts a week on the Sunday, whatever day inside it is given', () => {
    for (const d of [3, 4, 5, 6, 7, 8, 9]) expect(dayKey(weekStart(new Date(2027, 0, d)))).toBe('2027-01-03')
    expect(dayKey(weekStart(new Date(2027, 0, 1)))).toBe('2026-12-27')
  })
  it('lists the seven days of a week', () => {
    const days = weekDays(new Date(2027, 0, 3))
    expect(days.map((d) => d.day)).toEqual([3, 4, 5, 6, 7, 8, 9])
    expect(days[0].key).toBe('2027-01-03')
    expect(days[6].key).toBe('2027-01-09')
  })
  it('writes a stretch of days as a title, inside a month, across two and across a year', () => {
    const t = (a, b) => rangeTitle(new Date(...a), new Date(...b))
    expect(t([2027, 0, 3], [2027, 0, 10])).toBe('Jan 3 – 9, 2027')
    expect(t([2027, 0, 31], [2027, 1, 7])).toBe('Jan 31 – Feb 6, 2027')
    expect(t([2026, 11, 27], [2027, 0, 3])).toBe('Dec 27, 2026 – Jan 2, 2027')
  })
  it('shows six weeks of the list at a time', () => {
    expect(LIST_DAYS).toBe(42)
  })
})

describe('answers and what is coming up', () => {
  it('writes who is coming, with names only when there are some', () => {
    expect(whoText(3, ['Ann', 'Bob', 'Cy'])).toBe('Ann, Bob, Cy')
    expect(whoText(15, ['Ann', 'Bob'])).toBe('Ann, Bob and 13 more')
    expect(whoText(4, null)).toBe('4')
    expect(rsvpText({ going: 5, maybe: 2 })).toBe('5 going · 2 maybe')
    expect(rsvpText({ going: 0, maybe: 1 })).toBe('1 maybe')
    expect(rsvpText({ going: 0, maybe: 0 })).toBe('')
    expect(rsvpText(null)).toBe('')
  })
  it('adds who is coming to an event\'s hover card, naming them when the names are there', () => {
    const at = new Date(2027, 1, 5, 13).getTime()
    const item = { type: 'event', title: 'Mass', at, kind: 'mass', repeats: false, location: '', description: '', raw: {}, rsvp: { going: 3, maybe: 1, names: { going: ['Ann', 'Bob'], maybe: ['Cy'] } } }
    expect(Object.fromEntries(itemDetails(item).rows)).toMatchObject({ Going: 'Ann, Bob and 1 more', Maybe: 'Cy' })
    expect(Object.fromEntries(itemDetails({ ...item, rsvp: { going: 3, maybe: 0, names: null } }).rows)).toMatchObject({ Going: '3' })
    expect(itemDetails({ ...item, rsvp: null }).rows.map(([l]) => l)).toEqual(['When'])
  })
  it('lets a day be answered until it is over (three hours after the start when there is no end)', () => {
    const now = Date.parse('2027-02-05T12:00:00Z')
    expect(isOpen({ at: now + 3_600_000, endsAt: null }, now)).toBe(true)
    expect(isOpen({ at: now - 2 * 3_600_000, endsAt: null }, now)).toBe(true)
    expect(isOpen({ at: now - 4 * 3_600_000, endsAt: null }, now)).toBe(false)
    expect(isOpen({ at: now - 4 * 3_600_000, endsAt: now + 1 }, now)).toBe(true)
  })
  it('picks the next few things: events still on or to come, and competitions that have not started', () => {
    const now = Date.parse('2027-02-05T12:00:00Z')
    const iso = (h) => new Date(now + h * 3_600_000).toISOString()
    const events = [
      { id: 1, title: 'Over', kind: 'mass', startsAt: iso(-10), endsAt: iso(-9) },
      { id: 2, title: 'On now', kind: 'mass', startsAt: iso(-1), endsAt: iso(1) },
      { id: 3, title: 'Later', kind: 'social', startsAt: iso(30) },
      { id: 4, title: 'Soon', kind: 'learner', startsAt: iso(2) },
    ]
    const races = [{ kind: 'competition', id: 9, title: 'Race', status: 'scheduled', startsAt: iso(5), endsAt: iso(50), url: '/competitions/9' }, { kind: 'bingo', id: 8, title: 'Running', status: 'running', startsAt: iso(-20), endsAt: iso(50), url: '/x' }]
    const out = nextUp(events, races, now, 3)
    expect(out.map((i) => i.title)).toEqual(['On now', 'Soon', 'Race'])
    expect(nextUp(events, races, now, 10).map((i) => i.title)).toEqual(['On now', 'Soon', 'Race', 'Later'])
  })
  it('says when: on now, today, tomorrow or the day', () => {
    const now = new Date(2027, 1, 5, 12)
    const at = (d, h) => new Date(2027, 1, d, h).getTime()
    expect(whenText({ type: 'event', at: at(5, 11) }, now)).toBe('On now')
    expect(whenText({ type: 'event', at: at(5, 19) }, now)).toMatch(/^Today, /)
    expect(whenText({ type: 'event', at: at(6, 19) }, now)).toMatch(/^Tomorrow, /)
    expect(whenText({ type: 'event', at: at(9, 19) }, now)).toMatch(/^Tue, Feb 9, /)
    expect(whenText({ type: 'race', at: at(5, 11) }, now)).toMatch(/^Today, /)
  })
})
