// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('../../server/src/db.js', () => ({ pool: { query } }))
const enqueue = vi.fn(async () => true)
vi.mock('../../server/src/services/clanEvents.service.js', () => ({ enqueueClanEvent: enqueue }))

const { addEvent, calendarFor, deleteEvent, queueCalendarReminders, skipOccurrence, updateEvent } = await import('../../server/src/services/clanCalendar.service.js')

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
    expect(JSON.parse(query.mock.calls.at(-1)[1][2])).toEqual([Date.parse('2027-02-12T00:00:00Z')])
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
    expect(query.mock.calls[0][0]).toMatch(/discord_webhook IS NOT NULL/)
    expect(query.mock.calls[0][0]).toMatch(/'calendar'/)
  })
})
