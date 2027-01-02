import { pool } from '../db.js'
import { ClanError, ownedPlayerIds } from './clans.service.js'
import { enqueueClanEvent } from './clanEvents.service.js'
import { buildIcs, cleanEvent, occurrences, remindersDue } from '../utils/clanCalendar.js'

// A clan's calendar: the events its owner and moderators add, shown together with its competitions and bingos. Repeating events are expanded
// here for the month being looked at (utils/clanCalendar.js does the date work). Connected Discord channels are reminded before an event starts.

const SITE = () => process.env.SITE_URL || 'https://tickgains.com'
const DAY = 86_400_000
// Each clan may keep this many events, so a calendar cannot grow without end.
const MAX_EVENTS = 200

// The stored row as the utils use it: times in milliseconds.
const ms = (d) => (d == null ? null : new Date(d).getTime())
const asEvent = (r) => ({
  id: r.id,
  title: r.title,
  kind: r.kind,
  description: r.description,
  location: r.location,
  startsAt: ms(r.starts_at),
  endsAt: ms(r.ends_at),
  tz: r.tz,
  repeatEvery: r.repeat_every,
  repeatUntil: ms(r.repeat_until),
  skipped: (r.skipped || []).map(Number),
  remindMinutes: r.remind_minutes,
  createdAt: ms(r.created_at),
})

/** One event as the page gets it (ISO times), with the rule it repeats by so the form can show it again. */
const shape = (e) => ({
  id: e.id,
  title: e.title,
  kind: e.kind,
  description: e.description,
  location: e.location,
  startsAt: new Date(e.startsAt).toISOString(),
  endsAt: e.endsAt != null ? new Date(e.endsAt).toISOString() : null,
  tz: e.tz,
  repeatEvery: e.repeatEvery,
  repeatUntil: e.repeatUntil != null ? new Date(e.repeatUntil).toISOString() : null,
  remindMinutes: e.remindMinutes,
})

async function eventsOf(clanId) {
  const { rows } = await pool.query('SELECT * FROM clan_calendar_events WHERE clan_id = $1 ORDER BY starts_at, id', [clanId])
  return rows.map(asEvent)
}

// Competitions and bingos of a clan that touch a window, as { kind, id, title, status, startsAt, endsAt, url } (milliseconds). Cancelled ones are left out.
async function racesIn(clan, from, to) {
  const [comps, bingos] = await Promise.all([
    pool.query(`SELECT id, title, status, starts_at, ends_at FROM competitions WHERE clan_id = $1 AND status <> 'cancelled' AND starts_at < $3 AND ends_at >= $2 ORDER BY starts_at LIMIT 100`, [clan.id, new Date(from), new Date(to)]),
    pool.query(`SELECT id, title, status, starts_at, ends_at FROM bingo_events WHERE clan_id = $1 AND status <> 'cancelled' AND starts_at < $3 AND ends_at >= $2 ORDER BY starts_at LIMIT 100`, [clan.id, new Date(from), new Date(to)]),
  ])
  const make = (kind, r, url) => ({ kind, id: r.id, title: r.title, status: r.status, startsAt: ms(r.starts_at), endsAt: ms(r.ends_at), url })
  return [...comps.rows.map((r) => make('competition', r, `/competitions/${r.id}`)), ...bingos.rows.map((r) => make('bingo', r, `/clans/${clan.slug}/bingo/${r.id}`))].sort((a, b) => a.startsAt - b.startsAt)
}

/** What is on in a window (milliseconds, at most 62 days): the clan's events (repeating ones expanded) and its competitions and bingos. */
export async function calendarFor(clan, fromMs, toMs, viewer = {}) {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) throw new ClanError('Ask for a range of dates.')
  if (toMs - fromMs > 62 * DAY) throw new ClanError('Ask for two months at most.')
  const events = await eventsOf(clan.id)
  const items = []
  for (const e of events) {
    for (const o of occurrences(e, fromMs, toMs)) {
      items.push({ ...shape(e), startsAt: new Date(o.start).toISOString(), endsAt: o.end != null ? new Date(o.end).toISOString() : null, firstStartsAt: new Date(e.startsAt).toISOString(), repeats: e.repeatEvery > 0 })
    }
  }
  items.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const answers = await rsvpsFor(items, viewer)
  for (const it of items) it.rsvp = answers.get(`${it.id}:${Date.parse(it.startsAt)}`) || { going: 0, maybe: 0, mine: null, names: null }
  const races = (await racesIn(clan, fromMs, toMs)).map((r) => ({ ...r, startsAt: new Date(r.startsAt).toISOString(), endsAt: new Date(r.endsAt).toISOString() }))
  return { events: items, races }
}

/** The clan's calendar as an .ics file text. */
export async function icsFor(clan) {
  const now = Date.now()
  const events = await eventsOf(clan.id)
  const races = (await racesIn(clan, now - 30 * DAY, now + 365 * DAY)).map((r) => ({
    uid: `${r.kind}-${r.id}`,
    title: r.title,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    url: `${SITE()}${r.url}`,
  }))
  return buildIcs(clan, events, races, now, SITE())
}

// --- changing the calendar (owner and moderators) ---------------------------------------------------------------------------------------

function checked(body) {
  const { value, error } = cleanEvent(body)
  if (error) throw new ClanError(error)
  return value
}

export async function addEvent(clan, user, body) {
  const v = checked(body)
  const { rows: count } = await pool.query('SELECT count(*)::int AS n FROM clan_calendar_events WHERE clan_id = $1', [clan.id])
  if (count[0].n >= MAX_EVENTS) throw new ClanError(`A clan calendar holds ${MAX_EVENTS} events. Delete old ones first.`)
  const { rows } = await pool.query(
    `INSERT INTO clan_calendar_events (clan_id, title, kind, description, location, starts_at, ends_at, tz, repeat_every, repeat_until, remind_minutes, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
    [clan.id, v.title, v.kind, v.description, v.location, new Date(v.startsAt), v.endsAt != null ? new Date(v.endsAt) : null, v.tz, v.repeatEvery, v.repeatUntil != null ? new Date(v.repeatUntil) : null, v.remindMinutes, user?.id ?? null],
  )
  return { event: shape(asEvent(rows[0])) }
}

async function ownEvent(clan, id) {
  const { rows } = await pool.query('SELECT * FROM clan_calendar_events WHERE id = $1 AND clan_id = $2', [Number(id) || 0, clan.id])
  if (!rows[0]) throw new ClanError('That event does not exist.', 404)
  return rows[0]
}

/** Changes an event. Taking away its old skipped days is right: a new start time makes the old ones meaningless. */
export async function updateEvent(clan, id, body) {
  const existing = asEvent(await ownEvent(clan, id))
  const v = checked(body)
  const { rows } = await pool.query(
    `UPDATE clan_calendar_events SET title = $3, kind = $4, description = $5, location = $6, starts_at = $7, ends_at = $8, tz = $9, repeat_every = $10, repeat_until = $11,
       remind_minutes = $12, skipped = '[]'::jsonb WHERE id = $1 AND clan_id = $2 RETURNING *`,
    [Number(id), clan.id, v.title, v.kind, v.description, v.location, new Date(v.startsAt), v.endsAt != null ? new Date(v.endsAt) : null, v.tz, v.repeatEvery, v.repeatUntil != null ? new Date(v.repeatUntil) : null, v.remindMinutes],
  )
  // Answers belong to the days as they were: when the start time moves they no longer mean anything.
  if (new Date(v.startsAt).getTime() !== existing.startsAt) await pool.query('DELETE FROM clan_event_rsvps WHERE event_id = $1', [Number(id)])
  return { event: shape(asEvent(rows[0])) }
}

/** Takes one occurrence of a repeating event off the calendar (`at` is its start time). */
export async function skipOccurrence(clan, id, at) {
  const row = await ownEvent(clan, id)
  const e = asEvent(row)
  const start = new Date(at).getTime()
  if (!e.repeatEvery) throw new ClanError('Only a repeating event can skip one day. Delete this event instead.')
  if (!occurrences(e, start, start + 1).some((o) => o.start === start)) throw new ClanError('That event does not happen then.')
  await pool.query(`UPDATE clan_calendar_events SET skipped = skipped || $3::jsonb WHERE id = $1 AND clan_id = $2`, [e.id, clan.id, JSON.stringify([start])])
  await pool.query('DELETE FROM clan_event_rsvps WHERE event_id = $1 AND starts_at = $2', [e.id, new Date(start)])
  return { skipped: true }
}

export async function deleteEvent(clan, id) {
  await ownEvent(clan, id)
  await pool.query('DELETE FROM clan_calendar_events WHERE id = $1 AND clan_id = $2', [Number(id), clan.id])
  return { deleted: true }
}

// --- saying you are coming ---------------------------------------------------------------------------------------------------------------

const ANSWERS = ['going', 'maybe']
// How long an event with no end time counts as still on, for answering and for "next up".
export const OPEN_AFTER_MS = 3 * 3_600_000
const NAMES_SHOWN = 12

/**
 * The answers for the days in `items` (their `id` and `startsAt`), as a Map of "id:startMs" -> { going, maybe, mine, names }. Everyone gets the counts;
 * `names` (up to a dozen each, by the time they answered) only goes to clan members (`viewer.member`), and `mine` is the viewer's own answer.
 */
export async function rsvpsFor(items, viewer = {}) {
  const out = new Map()
  const ids = [...new Set(items.map((i) => i.id).filter(Number.isInteger))]
  if (!ids.length) return out
  const starts = items.map((i) => Date.parse(i.startsAt))
  const { rows } = await pool.query(
    `SELECT r.event_id, r.starts_at, r.user_id, r.answer, p.display_name AS name FROM clan_event_rsvps r LEFT JOIN players p ON p.id = r.player_id
     WHERE r.event_id = ANY($1::int[]) AND r.starts_at >= $2 AND r.starts_at <= $3 ORDER BY r.created_at`,
    [ids, new Date(Math.min(...starts)), new Date(Math.max(...starts))],
  )
  for (const r of rows) {
    const key = `${r.event_id}:${new Date(r.starts_at).getTime()}`
    const got = out.get(key) || { going: 0, maybe: 0, mine: null, names: viewer.member ? { going: [], maybe: [] } : null }
    got[r.answer]++
    if (viewer.userId && r.user_id === viewer.userId) got.mine = r.answer
    if (got.names && got.names[r.answer].length < NAMES_SHOWN) got.names[r.answer].push(r.name || 'A member')
    out.set(key, got)
  }
  return out
}

/**
 * A member's answer for one day of an event: 'going', 'maybe', or 'none' to take it back. Only members answer, only for days that are on the calendar and
 * not over. Returns the day's counts so the page can show them at once.
 */
export async function setRsvp(clan, user, role, id, at, answer) {
  if (!role) throw new ClanError('Only members of this clan can say they are coming.', 403)
  if (answer !== 'none' && !ANSWERS.includes(answer)) throw new ClanError('Say going, maybe or none.')
  const row = await ownEvent(clan, id)
  const e = asEvent(row)
  const start = new Date(at).getTime()
  const day = Number.isFinite(start) ? occurrences(e, start, start + 1).find((o) => o.start === start) : null
  if (!day) throw new ClanError('That event does not happen then.')
  if ((day.end ?? day.start + OPEN_AFTER_MS) < Date.now()) throw new ClanError('That event is over.')
  if (answer === 'none') {
    await pool.query('DELETE FROM clan_event_rsvps WHERE event_id = $1 AND starts_at = $2 AND user_id = $3', [e.id, new Date(start), user.id])
  } else {
    // The answer is filed under the member's own player in this clan (the owner may have none there).
    const owned = await ownedPlayerIds(user.id)
    const { rows: mine } = owned.length ? await pool.query('SELECT player_id FROM clan_members WHERE clan_id = $1 AND player_id = ANY($2::int[]) LIMIT 1', [clan.id, owned]) : { rows: [] }
    await pool.query(
      `INSERT INTO clan_event_rsvps (event_id, starts_at, user_id, player_id, answer) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (event_id, starts_at, user_id) DO UPDATE SET answer = EXCLUDED.answer, player_id = EXCLUDED.player_id`,
      [e.id, new Date(start), user.id, mine[0]?.player_id ?? null, answer],
    )
  }
  const got = (await rsvpsFor([{ id: e.id, startsAt: new Date(start).toISOString() }], { userId: user.id, member: true })).get(`${e.id}:${start}`)
  return { rsvp: got || { going: 0, maybe: 0, mine: null, names: { going: [], maybe: [] } } }
}

// --- Discord reminders ------------------------------------------------------------------------------------------------------------------

/**
 * Queues a reminder for every event that starts soon, for each connected clan that has calendar posts on. Run every minute by the Discord job; an event is
 * only ever reminded once per occurrence (the key holds the event and its start). An event added after its reminder time gets no late reminder.
 */
export async function queueCalendarReminders(now = Date.now()) {
  // Answers for days well in the past are of no use any more.
  await pool.query(`DELETE FROM clan_event_rsvps WHERE starts_at < $1`, [new Date(now - 60 * DAY)])
  const { rows } = await pool.query(
    `SELECT e.* FROM clan_calendar_events e JOIN clans c ON c.id = e.clan_id
     WHERE c.discord_webhook IS NOT NULL AND COALESCE((c.discord_settings ->> 'calendar')::boolean, true) AND e.remind_minutes > 0
       AND (e.repeat_every > 0 OR e.starts_at > $1) AND (e.repeat_until IS NULL OR e.repeat_until > $1)`,
    [new Date(now)],
  )
  let queued = 0
  for (const row of rows) {
    const e = asEvent(row)
    for (const o of remindersDue(e, now, e.createdAt)) {
      const payload = { title: e.title, kind: e.kind, startsAt: new Date(o.start).toISOString(), endsAt: o.end != null ? new Date(o.end).toISOString() : null, location: e.location, description: e.description }
      try {
        if (await enqueueClanEvent(row.clan_id, 'calendar_reminder', payload, `cal:${e.id}:${o.start}`)) queued++
      } catch (err) {
        console.error(`[clan-calendar] could not queue a reminder for event ${e.id}:`, err.message)
      }
    }
  }
  return queued
}
