// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('../../server/src/db.js', () => ({ pool: { query } }))
const enqueue = vi.fn(async () => true)
const ownedPlayerIds = vi.fn(async () => [7])
vi.mock('../../server/src/services/clans.service.js', async (orig) => ({ ...(await orig()), ownedPlayerIds }))
vi.mock('../../server/src/services/clanEvents.service.js', () => ({ enqueueClanEvent: enqueue }))

const { addEvent, calendarFor, deleteEvent, queueCalendarReminders, rsvpsFor, setRsvp, skipOccurrence, updateEvent } = await import('../../server/src/services/clanCalendar.service.js')

const clan = { id: 3, slug: 'iron-clan', name: 'Iron Clan' }
const HOUR = 3_600_000
const row = (over = {}) => ({
  id: 11,
  clan_id: 3,
  title: 'BOTW',
  kind: 'contest',
  description: '',
  location: '',
  starts_at: new Date('2027-02-05T00:00:00Z'),
  ends_at: null,
  tz: 'America/New_York',
  repeat_every: 1,
  repeat_until: null,
  skipped: [],
  remind_minutes: 60,
  created_at: new Date('2027-01-01T00:00:00Z'),
  ...over,
})

beforeEach(() => {
  query.mockReset()
  enqueue.mockClear()
})

describe('reading the calendar', () => {
  it('writes repeating events out for the window, beside competitions and bingos', async () => {
    query.mockImplementation(async (sql) => {
      if (/FROM clan_calendar_events/.test(sql)) return { rows: [row()] }
      if (/FROM competitions/.test(sql)) return { rows: [{ id: 9, title: 'Mining race', status: 'running', starts_at: new Date('2027-02-03T00:00:00Z'), ends_at: new Date('2027-02-10T00:00:00Z') }] }
      return { rows: [] }
    })
    const out = await calendarFor(clan, Date.parse('2027-02-01T00:00:00Z'), Date.parse('2027-03-01T00:00:00Z'))
    expect(out.events.map((e) => e.startsAt)).toEqual(['2027-02-05T00:00:00.000Z', '2027-02-12T00:00:00.000Z', '2027-02-19T00:00:00.000Z', '2027-02-26T00:00:00.000Z'])
    expect(out.events[0]).toMatchObject({ id: 11, title: 'BOTW', repeats: true, firstStartsAt: '2027-02-05T00:00:00.000Z' })
    expect(out.races).toEqual([{ kind: 'competition', id: 9, title: 'Mining race', status: 'running', startsAt: '2027-02-03T00:00:00.000Z', endsAt: '2027-02-10T00:00:00.000Z', url: '/competitions/9' }])
  })
  it('refuses a missing or huge range', async () => {
    await expect(calendarFor(clan, NaN, 5)).rejects.toThrow('range')
    await expect(calendarFor(clan, 0, 90 * 86_400_000)).rejects.toThrow('two months')
  })
})

describe('changing it', () => {
  const body = { title: 'Mass', startsAt: '2027-02-05T20:00:00Z', tz: 'UTC', repeatEvery: 0, remindMinutes: 30 }
  it('adds an event the owner typed', async () => {
    query.mockResolvedValueOnce({ rows: [{ n: 0 }] }).mockResolvedValueOnce({ rows: [row({ id: 5, title: 'Mass', repeat_every: 0 })] })
    const { event } = await addEvent(clan, { id: 1 }, body)
    expect(event).toMatchObject({ id: 5, title: 'Mass' })
    expect(query.mock.calls[1][1][0]).toBe(3)
  })
  it('turns away a bad event and a full calendar', async () => {
    await expect(addEvent(clan, { id: 1 }, { ...body, title: '' })).rejects.toThrow('name')
    query.mockResolvedValueOnce({ rows: [{ n: 200 }] })
    await expect(addEvent(clan, { id: 1 }, body)).rejects.toThrow('200 events')
  })
  it('will not touch another clan\'s event', async () => {
    query.mockResolvedValue({ rows: [] })
    await expect(updateEvent(clan, 99, body)).rejects.toThrow('does not exist')
    await expect(deleteEvent(clan, 99)).rejects.toThrow('does not exist')
    expect(query.mock.calls.every(([sql]) => !/^(UPDATE|DELETE)/.test(sql.trim()))).toBe(true)
  })
  it('skips one real occurrence of a repeating event and refuses anything else', async () => {
    query.mockResolvedValue({ rows: [row()] })
    await expect(skipOccurrence(clan, 11, '2027-02-12T00:00:00Z')).resolves.toEqual({ skipped: true })
    const set = query.mock.calls.find((c) => /SET skipped = skipped/.test(c[0]))
    expect(JSON.parse(set[1][2])).toEqual([Date.parse('2027-02-12T00:00:00Z')])
    // The answers for the day that was taken off go with it.
    expect(query.mock.calls.some((c) => /DELETE FROM clan_event_rsvps WHERE event_id = \$1 AND starts_at = \$2/.test(c[0]) && c[1][0] === 11)).toBe(true)
    await expect(skipOccurrence(clan, 11, '2027-02-13T00:00:00Z')).rejects.toThrow('does not happen')
    query.mockResolvedValue({ rows: [row({ repeat_every: 0 })] })
    await expect(skipOccurrence(clan, 11, '2027-02-05T00:00:00Z')).rejects.toThrow('Delete')
  })
})

describe('Discord reminders', () => {
  const start = Date.parse('2027-02-05T00:00:00Z')
  it('queues one reminder for an event starting within its reminder time, keyed by event and start', async () => {
    query.mockResolvedValue({ rows: [row({ repeat_every: 0, location: 'World 330' })] })
    expect(await queueCalendarReminders(start - 30 * 60_000)).toBe(1)
    const [clanId, kind, payload, key] = enqueue.mock.calls[0]
    expect(clanId).toBe(3)
    expect(kind).toBe('calendar_reminder')
    expect(payload).toMatchObject({ title: 'BOTW', startsAt: '2027-02-05T00:00:00.000Z', location: 'World 330' })
    expect(key).toBe(`cal:11:${start}`)
  })
  it('queues nothing while the event is still far away', async () => {
    query.mockResolvedValue({ rows: [row({ repeat_every: 0 })] })
    expect(await queueCalendarReminders(start - 5 * HOUR)).toBe(0)
    expect(enqueue).not.toHaveBeenCalled()
  })
  it('reminds the next week of a repeating event', async () => {
    query.mockResolvedValue({ rows: [row()] })
    await queueCalendarReminders(start + 7 * 86_400_000 - 20 * 60_000)
    expect(enqueue.mock.calls[0][3]).toBe(`cal:11:${start + 7 * 86_400_000}`)
  })
  it('only asks for connected clans that have calendar posts on', async () => {
    query.mockResolvedValue({ rows: [] })
    await queueCalendarReminders(start)
    const ask = query.mock.calls.find((c) => /discord_webhook IS NOT NULL/.test(c[0]))[0]
    expect(ask).toMatch(/'calendar'/)
  })
})

describe('saying you are coming', () => {
  const day = '2027-02-12T00:00:00.000Z'
  const future = () => vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-02-10T00:00:00Z'))
  const answered = (rows) => query.mockImplementation(async (sql) => {
    if (/FROM clan_calendar_events/.test(sql)) return { rows: [row()] }
    if (/FROM clan_members/.test(sql)) return { rows: [{ player_id: 7 }] }
    if (/FROM clan_event_rsvps/.test(sql)) return { rows }
    return { rows: [] }
  })
  const vote = (user_id, answer, name) => ({ event_id: 11, starts_at: new Date(day), user_id, answer, name })

  it('counts the answers for a day, names them for members only, and marks the viewer\'s own', async () => {
    answered([vote(1, 'going', 'Ann'), vote(2, 'going', 'Bob'), vote(3, 'maybe', null)])
    const items = [{ id: 11, startsAt: day }]
    const member = (await rsvpsFor(items, { userId: 2, member: true })).get(`11:${Date.parse(day)}`)
    expect(member).toEqual({ going: 2, maybe: 1, mine: 'going', names: { going: ['Ann', 'Bob'], maybe: ['A member'] } })
    const outsider = (await rsvpsFor(items, {})).get(`11:${Date.parse(day)}`)
    expect(outsider).toEqual({ going: 2, maybe: 1, mine: null, names: null })
  })
  it('asks nothing when there are no events to answer for', async () => {
    expect((await rsvpsFor([], {})).size).toBe(0)
    expect(query).not.toHaveBeenCalled()
  })
  it('puts the answers on the days of the calendar', async () => {
    answered([vote(1, 'maybe', 'Ann')])
    const out = await calendarFor(clan, Date.parse('2027-02-01T00:00:00Z'), Date.parse('2027-03-01T00:00:00Z'), { userId: 1, member: true })
    expect(out.events.find((e) => e.startsAt === day).rsvp).toMatchObject({ going: 0, maybe: 1, mine: 'maybe' })
    expect(out.events[0].rsvp).toMatchObject({ going: 0, maybe: 0, mine: null })
  })

  it('saves a member\'s answer under their player in the clan and gives the counts back', async () => {
    future()
    answered([vote(1, 'going', 'Ann')])
    const out = await setRsvp(clan, { id: 1 }, 'member', 11, day, 'going')
    const insert = query.mock.calls.find((c) => /INSERT INTO clan_event_rsvps/.test(c[0]))
    expect(insert[1]).toEqual([11, new Date(day), 1, 7, 'going'])
    expect(out.rsvp).toMatchObject({ going: 1, mine: 'going' })
    vi.restoreAllMocks()
  })
  it('takes an answer back with "none"', async () => {
    future()
    answered([])
    await setRsvp(clan, { id: 1 }, 'member', 11, day, 'none')
    expect(query.mock.calls.some((c) => /DELETE FROM clan_event_rsvps WHERE event_id = \$1 AND starts_at = \$2 AND user_id = \$3/.test(c[0]))).toBe(true)
    expect(query.mock.calls.some((c) => /INSERT INTO clan_event_rsvps/.test(c[0]))).toBe(false)
    vi.restoreAllMocks()
  })
  it('is for members only, and only for real answers on days that are on and not over', async () => {
    future()
    answered([])
    await expect(setRsvp(clan, { id: 1 }, null, 11, day, 'going')).rejects.toThrow('Only members')
    await expect(setRsvp(clan, { id: 1 }, 'member', 11, day, 'yes')).rejects.toThrow('going, maybe or none')
    await expect(setRsvp(clan, { id: 1 }, 'member', 11, '2027-02-13T00:00:00.000Z', 'going')).rejects.toThrow('does not happen')
    await expect(setRsvp(clan, { id: 1 }, 'member', 11, 'nonsense', 'going')).rejects.toThrow('does not happen')
    await expect(setRsvp(clan, { id: 1 }, 'member', 11, '2027-02-05T00:00:00.000Z', 'going')).rejects.toThrow('over')
    expect(query.mock.calls.some((c) => /INSERT INTO clan_event_rsvps/.test(c[0]))).toBe(false)
    vi.restoreAllMocks()
  })
  it('drops all answers when an event\'s start time changes, and keeps them when it does not', async () => {
    query.mockImplementation(async (sql) => (/FROM clan_calendar_events|UPDATE clan_calendar_events/.test(sql) ? { rows: [row()] } : { rows: [] }))
    const sameStart = { title: 'BOTW', startsAt: '2027-02-05T00:00:00Z', tz: 'UTC', repeatEvery: 1, remindMinutes: 60 }
    await updateEvent(clan, 11, sameStart)
    expect(query.mock.calls.some((c) => /DELETE FROM clan_event_rsvps/.test(c[0]))).toBe(false)
    await updateEvent(clan, 11, { ...sameStart, startsAt: '2027-02-05T01:00:00Z' })
    expect(query.mock.calls.some((c) => /DELETE FROM clan_event_rsvps WHERE event_id = \$1$/.test(c[0]))).toBe(true)
  })
})
