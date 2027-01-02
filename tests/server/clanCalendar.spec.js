// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildIcs, cleanEvent, occurrences, remindersDue, validTimeZone, zonedToUtc } from '../../server/src/utils/clanCalendar.js'
import { calendarReminderMessage, messagesFor, settingOf } from '../../server/src/utils/clanDiscord.js'

const DAY = 86_400_000
const HOUR = 3_600_000
const clan = { slug: 'iron-clan', name: 'Iron Clan' }
const iso = (ms) => new Date(ms).toISOString()

// Thursday 2027-02-04 19:00 in New York (EST, UTC-5) is 00:00 UTC on the 5th.
const WEEKLY = { id: 7, title: 'BOTW', startsAt: Date.UTC(2027, 1, 5, 0, 0), endsAt: Date.UTC(2027, 1, 5, 2, 0), tz: 'America/New_York', repeatEvery: 1, repeatUntil: null, skipped: [] }

describe('time zones', () => {
  it('knows real zone names and refuses the rest', () => {
    expect(validTimeZone('America/New_York')).toBe(true)
    expect(validTimeZone('UTC')).toBe(true)
    for (const bad of ['', 'Mars/Base', 'x'.repeat(80), null, 42]) expect(validTimeZone(bad)).toBe(false)
  })
  it('turns a wall-clock time into the right instant, winter and summer', () => {
    expect(iso(zonedToUtc(2027, 2, 4, 19, 0, 'America/New_York'))).toBe('2027-02-05T00:00:00.000Z')
    expect(iso(zonedToUtc(2027, 7, 1, 19, 0, 'America/New_York'))).toBe('2027-07-01T23:00:00.000Z')
    expect(iso(zonedToUtc(2027, 7, 1, 19, 0, 'Europe/London'))).toBe('2027-07-01T18:00:00.000Z')
  })
})

describe('where a repeating event falls', () => {
  it('happens once when it does not repeat', () => {
    const once = { ...WEEKLY, repeatEvery: 0 }
    expect(occurrences(once, Date.UTC(2027, 1, 1), Date.UTC(2027, 2, 1))).toEqual([{ start: once.startsAt, end: once.endsAt }])
    expect(occurrences(once, Date.UTC(2027, 2, 1), Date.UTC(2027, 3, 1))).toEqual([])
  })
  it('repeats every week, and every two weeks', () => {
    const weeks = occurrences(WEEKLY, Date.UTC(2027, 1, 1), Date.UTC(2027, 1, 28)).map((o) => o.start)
    expect(weeks).toEqual([0, 1, 2, 3].map((k) => WEEKLY.startsAt + k * 7 * DAY))
    const every2 = occurrences({ ...WEEKLY, repeatEvery: 2 }, Date.UTC(2027, 1, 1), Date.UTC(2027, 2, 15)).map((o) => o.start)
    expect(every2).toEqual([0, 2, 4].map((k) => WEEKLY.startsAt + k * 7 * DAY))
  })
  it('stays at the same wall-clock time when the clocks change', () => {
    // US clocks go forward on 2027-03-14: 19:00 is then 23:00 UTC instead of 00:00 UTC.
    const all = occurrences(WEEKLY, Date.UTC(2027, 2, 1), Date.UTC(2027, 3, 1))
    const hours = all.map((o) => new Date(o.start).getUTCHours())
    expect(hours).toEqual([0, 0, 23, 23, 23].slice(0, all.length))
    expect(all.every((o) => o.end - o.start === 2 * HOUR)).toBe(true)
  })
  it('stops after the last date and leaves out skipped days', () => {
    const until = { ...WEEKLY, repeatUntil: WEEKLY.startsAt + 14 * DAY }
    expect(occurrences(until, 0, Date.UTC(2028, 0, 1))).toHaveLength(3)
    const skipped = { ...WEEKLY, skipped: [WEEKLY.startsAt + 7 * DAY] }
    const starts = occurrences(skipped, Date.UTC(2027, 1, 1), Date.UTC(2027, 1, 28)).map((o) => o.start)
    expect(starts).toEqual([0, 2, 3].map((k) => WEEKLY.startsAt + k * 7 * DAY))
  })
  it('finds a far window without walking from the first week', () => {
    const far = occurrences(WEEKLY, Date.UTC(2029, 5, 1), Date.UTC(2029, 5, 30))
    expect(far.length).toBeGreaterThanOrEqual(4)
    expect(far.every((o) => o.end >= Date.UTC(2029, 5, 1) && o.start < Date.UTC(2029, 5, 30))).toBe(true)
  })
  it('still shows an event that began before the window but has not ended', () => {
    const late = { ...WEEKLY, repeatEvery: 0, startsAt: Date.UTC(2027, 1, 28, 22), endsAt: Date.UTC(2027, 2, 1, 3) }
    expect(occurrences(late, Date.UTC(2027, 2, 1), Date.UTC(2027, 3, 1))).toHaveLength(1)
  })
})

describe('what an event may contain', () => {
  const now = Date.UTC(2027, 0, 1)
  const good = { title: '  Nightmare  learner session ', kind: 'learner', description: 'Bring food', location: 'World 330', startsAt: '2027-01-10T20:00:00Z', tz: 'America/New_York', repeatEvery: 1, remindMinutes: 60 }
  it('accepts a good event and tidies it', () => {
    const { value } = cleanEvent(good, now)
    expect(value).toMatchObject({ title: 'Nightmare learner session', kind: 'learner', location: 'World 330', repeatEvery: 1, remindMinutes: 60, tz: 'America/New_York', endsAt: null })
  })
  it('explains what is wrong', () => {
    for (const [patch, text] of [
      [{ title: '  ' }, 'name'],
      [{ startsAt: 'soon' }, 'starts'],
      [{ startsAt: '2019-01-01T00:00:00Z' }, 'too far'],
      [{ endsAt: '2027-01-10T19:00:00Z' }, 'end after'],
      [{ endsAt: '2027-02-10T19:00:00Z' }, 'week'],
      [{ repeatEvery: 9 }, 'weekly'],
      [{ repeatUntil: '2027-01-01T00:00:00Z' }, 'before'],
      [{ remindMinutes: 7 }, 'remind'],
    ]) expect(cleanEvent({ ...good, ...patch }, now).error).toContain(text)
  })
  it('falls back to safe values for an unknown kind or zone, and drops a last date when it does not repeat', () => {
    const { value } = cleanEvent({ ...good, kind: 'party', tz: 'Mars/Base', repeatEvery: 0, repeatUntil: '2027-05-01T00:00:00Z' }, now)
    expect(value).toMatchObject({ kind: 'event', tz: 'UTC', repeatUntil: null })
  })
  it('cuts long text and removes control characters', () => {
    const { value } = cleanEvent({ ...good, title: `${'a'.repeat(200)}\u0007`, description: 'x'.repeat(900) }, now)
    expect(value.title).toHaveLength(80)
    expect(value.description).toHaveLength(500)
  })
})

describe('reminders', () => {
  const ev = { ...WEEKLY, repeatEvery: 0, remindMinutes: 60 }
  it('is due in the hour before the start, and not before or after', () => {
    expect(remindersDue(ev, ev.startsAt - 2 * HOUR)).toEqual([])
    expect(remindersDue(ev, ev.startsAt - 59 * 60_000)).toHaveLength(1)
    expect(remindersDue(ev, ev.startsAt + 1)).toEqual([])
  })
  it('is never sent for an event with no reminder', () => {
    expect(remindersDue({ ...ev, remindMinutes: 0 }, ev.startsAt - 1000)).toEqual([])
  })
  it('skips a reminder whose time had already passed when the event was added', () => {
    const now = ev.startsAt - 30 * 60_000
    expect(remindersDue(ev, now, now - 5 * 60_000)).toEqual([])
    expect(remindersDue(ev, now, ev.startsAt - 3 * HOUR)).toHaveLength(1)
  })
  it('finds the next week of a repeating event', () => {
    const due = remindersDue({ ...WEEKLY, remindMinutes: 30 }, WEEKLY.startsAt + 7 * DAY - 10 * 60_000, 0)
    expect(due.map((o) => o.start)).toEqual([WEEKLY.startsAt + 7 * DAY])
  })
})

describe('the Discord reminder', () => {
  it('belongs to the calendar setting', () => {
    expect(settingOf('calendar_reminder')).toBe('calendar')
  })
  it('shows the time in the reader\'s own zone, with the place and notes, and cannot mention anyone', () => {
    const { embeds } = calendarReminderMessage(clan, { title: '@everyone Nex mass', startsAt: '2027-02-05T00:00:00.000Z', endsAt: '2027-02-05T02:00:00.000Z', location: 'World 330', description: 'Bring food' })
    const [e] = embeds
    const start = Date.UTC(2027, 1, 5) / 1000
    expect(e.title).toBe(`everyone Nex mass starts <t:${start}:R>`)
    expect(e.description).toContain(`<t:${start}:F> to <t:${start + 7200}:t>`)
    expect(e.description).toContain('**Where:** World 330')
    expect(e.description).toContain('Bring food')
    expect(e.url).toBe('https://tickgains.com/clans/iron-clan?tab=calendar')
  })
  it('is posted on its own', () => {
    const out = messagesFor(clan, [{ id: 4, kind: 'calendar_reminder', payload: { title: 'Mass', startsAt: '2027-02-05T00:00:00.000Z' } }])
    expect(out).toHaveLength(1)
    expect(out[0].ids).toEqual([4])
    expect(out[0].body.embeds[0].title).toContain('Mass starts')
  })
})

describe('the calendar file', () => {
  const now = Date.UTC(2027, 0, 1)
  const ev = { ...WEEKLY, description: 'Bring food, and a friend; it is fun', location: 'World 330', remindMinutes: 30, repeatUntil: WEEKLY.startsAt + 7 * DAY }
  const ics = buildIcs(clan, [ev], [{ uid: 'competition-9', title: 'Mining race', startsAt: Date.UTC(2027, 0, 5), endsAt: Date.UTC(2027, 0, 12), url: 'https://tickgains.com/competitions/9' }], now)
  it('is a calendar with an event for each occurrence and each race', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(ics).toContain('SUMMARY:BOTW')
    expect(ics).toContain('DTSTART:20270205T000000Z')
    expect(ics).toContain('DTSTART:20270212T000000Z')
    expect(ics).toContain('UID:competition-9@tickgains.com')
    expect(ics).toContain('LOCATION:World 330')
    expect(ics).toContain('TRIGGER:-PT30M')
  })
  it('escapes commas, semicolons and line breaks, and keeps every line short', () => {
    expect(ics).toContain('Bring food\\, and a friend\\; it is fun')
    for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75)
  })
  it('gives an event with no end an hour', () => {
    const one = buildIcs(clan, [{ ...ev, endsAt: null, repeatEvery: 0, repeatUntil: null }], [], now)
    expect(one).toContain('DTEND:20270205T010000Z')
  })
})
