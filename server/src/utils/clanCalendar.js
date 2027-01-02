// A clan's calendar: the rules for what an event may contain, where a repeating event falls, and the calendar file members can subscribe to. Pure:
// nothing here touches the database or the network (services/clanCalendar.service.js does), so it is all tested directly (tests/server/clanCalendar.spec.js).

export const KINDS = ['event', 'mass', 'learner', 'social', 'contest']
// How long before the start the Discord channel is reminded. 0 means no reminder.
export const REMIND_CHOICES = [0, 15, 30, 60, 120, 180, 1440]
export const REPEAT_CHOICES = [0, 1, 2, 3, 4] // weeks apart; 0 = once
export const MAX_TITLE = 80
export const MAX_TEXT = 500
export const MAX_PLACE = 80

const MINUTE = 60_000
const DAY = 86_400_000
const YEAR = 366 * DAY
const MAX_LENGTH = 7 * DAY
// Most occurrences one request may expand (a month of an event that happens every week is a handful; this only guards a bad range).
const MAX_OCCURRENCES = 500

// ---------------------------------------------------------------------------------------------------------------------------------------
// Time zones
// ---------------------------------------------------------------------------------------------------------------------------------------

/** True for a time zone name the server knows ("America/New_York", "UTC"). */
export function validTimeZone(tz) {
  if (typeof tz !== 'string' || !tz || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

const formatters = new Map()
function formatterFor(tz) {
  if (!formatters.has(tz)) {
    formatters.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }))
  }
  return formatters.get(tz)
}

/** The wall-clock reading in `tz` at an instant (milliseconds): { y, m, d, h, mi }. */
export function zoneParts(ms, tz) {
  const out = {}
  for (const p of formatterFor(tz).formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value)
  return { y: out.year, m: out.month, d: out.day, h: out.hour % 24, mi: out.minute }
}

/** The instant (milliseconds) at which the wall clock in `tz` reads y-m-d h:mi. A time that does not exist (the hour skipped when clocks go forward) lands just after the gap. */
export function zonedToUtc(y, m, d, h, mi, tz) {
  const wanted = Date.UTC(y, m - 1, d, h, mi)
  let guess = wanted
  for (let i = 0; i < 3; i++) {
    const p = zoneParts(guess, tz)
    const diff = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - wanted
    if (diff === 0) break
    guess -= diff
  }
  return guess
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// What an event may contain
// ---------------------------------------------------------------------------------------------------------------------------------------

const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, max)
const oneLine = (text, max) => clean(text, max).replace(/\s*\n\s*/g, ' ')
const instant = (value) => {
  const ms = typeof value === 'number' ? value : Date.parse(String(value ?? ''))
  return Number.isFinite(ms) ? ms : null
}

/**
 * What the owner typed, checked: { value } (ready to store) or { error } (a sentence for the owner). `now` is milliseconds.
 * body: { title, kind, description, location, startsAt, endsAt?, tz, repeatEvery, repeatUntil?, remindMinutes }
 */
export function cleanEvent(body, now = Date.now()) {
  const title = oneLine(body?.title, MAX_TITLE)
  if (!title) return { error: 'Give the event a name.' }
  const startsAt = instant(body?.startsAt)
  if (startsAt === null) return { error: 'Pick when the event starts.' }
  if (startsAt < Date.UTC(2020, 0, 1) || startsAt > now + 3 * YEAR) return { error: 'That start time is too far away.' }
  let endsAt = null
  if (body?.endsAt != null && body.endsAt !== '') {
    endsAt = instant(body.endsAt)
    if (endsAt === null) return { error: 'The end time is not a valid time.' }
    if (endsAt <= startsAt) return { error: 'The event has to end after it starts.' }
    if (endsAt - startsAt > MAX_LENGTH) return { error: 'An event can last at most a week.' }
  }
  const repeatEvery = Number(body?.repeatEvery ?? 0)
  if (!REPEAT_CHOICES.includes(repeatEvery)) return { error: 'Choose once, weekly or every few weeks.' }
  let repeatUntil = null
  if (repeatEvery > 0 && body?.repeatUntil != null && body.repeatUntil !== '') {
    repeatUntil = instant(body.repeatUntil)
    if (repeatUntil === null) return { error: 'The last date is not a valid date.' }
    if (repeatUntil < startsAt) return { error: 'The last date is before the event starts.' }
    if (repeatUntil > startsAt + 3 * YEAR) return { error: 'Repeat for three years at most.' }
  }
  const remindMinutes = Number(body?.remindMinutes ?? 60)
  if (!REMIND_CHOICES.includes(remindMinutes)) return { error: 'Choose when to remind the clan.' }
  const kind = KINDS.includes(body?.kind) ? body.kind : 'event'
  return {
    value: {
      title,
      kind,
      description: clean(body?.description, MAX_TEXT),
      location: oneLine(body?.location, MAX_PLACE),
      startsAt,
      endsAt,
      tz: validTimeZone(body?.tz) ? body.tz : 'UTC',
      repeatEvery,
      repeatUntil: repeatEvery > 0 ? repeatUntil : null,
      remindMinutes,
    },
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// Where an event falls
// ---------------------------------------------------------------------------------------------------------------------------------------

/**
 * The times an event happens inside [from, to) (milliseconds), each { start, end } with `end` null when it has none. A repeating event keeps the same
 * wall-clock time in the time zone it was planned in, so it does not drift an hour when clocks change. Single occurrences listed in `skipped`
 * (their start times) are left out. `event` carries { startsAt, endsAt, tz, repeatEvery, repeatUntil, skipped }, each time as milliseconds.
 */
export function occurrences(event, from, to) {
  const start = event.startsAt
  const length = event.endsAt != null ? event.endsAt - start : null
  const skipped = new Set((event.skipped || []).map(Number))
  const at = (s) => ({ start: s, end: length != null ? s + length : null })
  const overlaps = (o) => o.start < to && (o.end ?? o.start) >= from
  if (!event.repeatEvery) {
    const only = at(start)
    return overlaps(only) && !skipped.has(start) ? [only] : []
  }
  const out = []
  const tz = validTimeZone(event.tz) ? event.tz : 'UTC'
  const base = zoneParts(start, tz)
  const stepDays = 7 * event.repeatEvery
  // Jump close to the range instead of walking from the first week.
  let k = Math.max(0, Math.floor((from - start - (length ?? 0)) / (stepDays * DAY)) - 1)
  for (; out.length < MAX_OCCURRENCES; k++) {
    const day = new Date(Date.UTC(base.y, base.m - 1, base.d + k * stepDays))
    const s = k === 0 ? start : zonedToUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), base.h, base.mi, tz)
    if (s >= to) break
    if (event.repeatUntil != null && s > event.repeatUntil) break
    const occ = at(s)
    if (overlaps(occ) && !skipped.has(s)) out.push(occ)
  }
  return out
}

/** The clan reminder for one event: the occurrences whose reminder time has come and whose start has not. `created` is when the event was added (milliseconds). */
export function remindersDue(event, now, created = 0) {
  if (!event.remindMinutes) return []
  const lead = event.remindMinutes * MINUTE
  return occurrences(event, now, now + lead + DAY).filter((o) => o.start > now && o.start - lead <= now && o.start - lead >= created - MINUTE)
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// The calendar file
// ---------------------------------------------------------------------------------------------------------------------------------------

const icsTime = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const icsText = (text) => String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

// Lines longer than 75 bytes are split, each continuation starting with a space (RFC 5545).
function fold(line) {
  const parts = []
  let current = ''
  let bytes = 0
  for (const ch of line) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
      bytes = 0
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/**
 * The clan's calendar as an .ics file. `events` are the clan's own (as stored), `races` are its competitions and bingos as { uid, title, startsAt, endsAt, url }
 * (milliseconds). Repeating events are written out one by one for the next year, so every calendar app keeps them at the right wall-clock time.
 */
export function buildIcs(clan, events, races, now = Date.now(), siteUrl = 'https://tickgains.com') {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TickGains//Clan calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(`${clan.name} on TickGains`)}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT6H']
  const stamp = icsTime(now)
  const page = `${siteUrl}/clans/${encodeURIComponent(clan.slug)}?tab=calendar`
  for (const ev of events) {
    for (const o of occurrences(ev, now - 30 * DAY, now + YEAR)) {
      const end = o.end ?? o.start + 60 * MINUTE
      const note = [ev.description, `More on TickGains: ${page}`].filter(Boolean).join('\n\n')
      lines.push('BEGIN:VEVENT', `UID:cal-${ev.id}-${o.start}@tickgains.com`, `DTSTAMP:${stamp}`, `DTSTART:${icsTime(o.start)}`, `DTEND:${icsTime(end)}`, `SUMMARY:${icsText(ev.title)}`, `DESCRIPTION:${icsText(note)}`)
      if (ev.location) lines.push(`LOCATION:${icsText(ev.location)}`)
      lines.push(`URL:${page}`)
      if (ev.remindMinutes) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(ev.title)}`, `TRIGGER:-PT${ev.remindMinutes}M`, 'END:VALARM')
      lines.push('END:VEVENT')
    }
  }
  for (const r of races) {
    lines.push('BEGIN:VEVENT', `UID:${r.uid}@tickgains.com`, `DTSTAMP:${stamp}`, `DTSTART:${icsTime(r.startsAt)}`, `DTEND:${icsTime(r.endsAt)}`, `SUMMARY:${icsText(r.title)}`, `URL:${r.url}`, 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return `${lines.map(fold).join('\r\n')}\r\n`
}
