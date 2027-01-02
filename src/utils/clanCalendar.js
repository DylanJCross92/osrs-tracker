// The clan calendar page's date work: the month grid, which day each item falls on, and the event form's values. All times are shown in the
// reader's own time zone (the calendar the clan shares is planned in one zone; everyone sees their own).

export const KINDS = [
  { value: 'event', label: 'Event' },
  { value: 'mass', label: 'Mass' },
  { value: 'learner', label: 'Learner session' },
  { value: 'social', label: 'Social' },
  { value: 'contest', label: 'Contest' },
]
export const kindLabel = (kind) => KINDS.find((k) => k.value === kind)?.label ?? 'Event'

export const REMIND_OPTIONS = [
  { value: 0, label: 'No reminder' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 180, label: '3 hours before' },
  { value: 1440, label: '1 day before' },
]
export const REPEAT_OPTIONS = [
  { value: 0, label: 'Does not repeat' },
  { value: 1, label: 'Every week' },
  { value: 2, label: 'Every 2 weeks' },
  { value: 3, label: 'Every 3 weeks' },
  { value: 4, label: 'Every 4 weeks' },
]

const pad = (n) => String(n).padStart(2, '0')

/** A local date as "2027-02-04" (the key a day is looked up by). */
export const dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/**
 * The weeks to draw for a month (Sunday first): { start, end, cells } where `start` is the first cell's midnight and `end` the midnight after the last,
 * both local, and each cell is { key, date, day, inMonth }. Five or six weeks, whichever the month needs.
 */
export function monthGrid(year, month) {
  const lead = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const weeks = Math.ceil((lead + days) / 7)
  const cells = []
  for (let i = 0; i < weeks * 7; i++) {
    const date = new Date(year, month, 1 - lead + i)
    cells.push({ key: dayKey(date), date, day: date.getDate(), inMonth: date.getMonth() === month })
  }
  return { start: cells[0].date, end: new Date(year, month, 1 - lead + weeks * 7), cells }
}

/**
 * What is on each day: a Map of day key to the items of that day, in time order. An event is one item; a competition or bingo is two, on the day it starts
 * and the day it ends (each { type: 'race', label: 'starts' | 'ends' }). `window` (two local dates) keeps out the days the page is not drawing.
 */
export function itemsByDay(events, races, window) {
  const lo = window ? window.start.getTime() : -Infinity
  const hi = window ? window.end.getTime() : Infinity
  const items = []
  for (const e of events || []) {
    const at = new Date(e.startsAt).getTime()
    items.push({ type: 'event', key: `e${e.id}:${at}`, id: e.id, at, endsAt: e.endsAt ? new Date(e.endsAt).getTime() : null, title: e.title, kind: e.kind, location: e.location, description: e.description, repeats: e.repeats, rsvp: e.rsvp || null, raw: e })
  }
  for (const r of races || []) {
    const start = new Date(r.startsAt).getTime()
    const end = new Date(r.endsAt).getTime()
    const base = { type: 'race', kind: r.kind, id: r.id, title: r.title, url: r.url, status: r.status }
    items.push({ ...base, key: `${r.kind}${r.id}:start`, at: start, label: 'starts' }, { ...base, key: `${r.kind}${r.id}:end`, at: end, label: 'ends' })
  }
  const byDay = new Map()
  for (const item of items.sort((a, b) => a.at - b.at)) {
    if (item.at < lo || item.at >= hi) continue
    const key = dayKey(new Date(item.at))
    byDay.set(key, [...(byDay.get(key) || []), item])
  }
  return byDay
}

/** "7:00 PM", in the reader's own time zone. */
export const timeText = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
/** The reader's time zone as it is usually written ("EST"). */
export function zoneName(date = new Date()) {
  try {
    return new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? ''
  } catch {
    return ''
  }
}
export const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** "Ann, Bob and 3 more" from a count and the first few names (members get names; everyone else just the count). */
export const whoText = (count, names) => (names?.length ? (count > names.length ? `${names.join(', ')} and ${count - names.length} more` : names.join(', ')) : String(count))

/** "5 going · 2 maybe", or '' when nobody has answered. */
export const rsvpText = (rsvp) => [rsvp?.going ? `${rsvp.going} going` : '', rsvp?.maybe ? `${rsvp.maybe} maybe` : ''].filter(Boolean).join(' · ')

/** How long an event with no end time counts as on (the same as the server's). */
export const OPEN_AFTER_MS = 3 * 3_600_000

/** Whether a day of an event can still be answered: it has not ended. */
export const isOpen = (item, now = Date.now()) => (item.endsAt ?? item.at + OPEN_AFTER_MS) >= now

/**
 * What is coming up: the events still on or not yet started, and competitions and bingos that have not started, soonest first, at most `limit`.
 * Gives items like itemsByDay's, with a competition or bingo appearing once (as its start).
 */
export function nextUp(events, races, now = Date.now(), limit = 3) {
  const items = []
  for (const e of events || []) {
    const at = new Date(e.startsAt).getTime()
    const endsAt = e.endsAt ? new Date(e.endsAt).getTime() : null
    if ((endsAt ?? at + OPEN_AFTER_MS) < now) continue
    items.push({ type: 'event', key: `e${e.id}:${at}`, id: e.id, at, endsAt, title: e.title, kind: e.kind, location: e.location, description: e.description, repeats: e.repeats, rsvp: e.rsvp || null, raw: e })
  }
  for (const r of races || []) {
    const at = new Date(r.startsAt).getTime()
    if (at < now) continue
    items.push({ type: 'race', key: `${r.kind}${r.id}:start`, kind: r.kind, id: r.id, title: r.title, url: r.url, status: r.status, at, label: 'starts' })
  }
  return items.sort((a, b) => a.at - b.at).slice(0, limit)
}

/** "On now", "Today, 7:00 PM", "Tomorrow, 7:00 PM" or "Sat, Jan 9, 7:00 PM" (the reader's own time). */
export function whenText(item, now = new Date()) {
  if (item.type === 'event' && item.at <= now.getTime()) return 'On now'
  const at = new Date(item.at)
  const days = Math.round((new Date(at.getFullYear(), at.getMonth(), at.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000)
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : at.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
  return `${day}, ${timeText(item.at)}`
}

/**
 * What the hover card on an item of the month says: { title, tag, kind, rows: [[label, value]], notes }. An event gets when it is, how it repeats, where, and
 * when Discord is reminded, with its notes in full; a competition or bingo gets when it starts or ends and how it stands. `item` is one of itemsByDay's.
 */
export function itemDetails(item) {
  const day = dayTitle(dayKey(new Date(item.at)))
  if (item.type === 'race') {
    const status = { scheduled: 'Not started yet', running: 'On now', finished: 'Finished' }[item.status]
    return {
      title: item.title,
      tag: item.kind === 'bingo' ? 'Bingo' : 'Competition',
      kind: 'race',
      rows: [[item.label === 'starts' ? 'Starts' : 'Ends', `${day}, ${timeText(item.at)}`], ...(status ? [['Status', status]] : [])],
      notes: '',
    }
  }
  const e = item.raw || {}
  const rows = [['When', `${day}, ${item.endsAt ? `${timeText(item.at)} to ${timeText(item.endsAt)}` : timeText(item.at)}`]]
  if (item.repeats) {
    const every = REPEAT_OPTIONS.find((r) => r.value === e.repeatEvery)?.label || 'Repeats'
    const until = e.repeatUntil ? ` until ${new Date(e.repeatUntil).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}` : ''
    rows.push(['Repeats', `${every}${until}`])
  }
  if (item.location) rows.push(['Where', item.location])
  if (e.remindMinutes) rows.push(['Discord reminder', REMIND_OPTIONS.find((r) => r.value === e.remindMinutes)?.label || `${e.remindMinutes} minutes before`])
  for (const [label, key] of [['Going', 'going'], ['Maybe', 'maybe']]) {
    const n = item.rsvp?.[key] || 0
    if (n) rows.push([label, whoText(n, item.rsvp.names?.[key])])
  }
  return { title: item.title, tag: kindLabel(item.kind), kind: item.kind, rows, notes: item.description || '' }
}

/** How many days the list view shows at a time. */
export const LIST_DAYS = 42

/** The Sunday at or before a date, as a local midnight. */
export const weekStart = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay())

/** The seven days from a Sunday: each { key, date, day, weekday } (weekday as "Sun"). */
export function weekDays(start) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    return { key: dayKey(date), date, day: date.getDate(), weekday: date.toLocaleDateString([], { weekday: 'short' }) }
  })
}

/** "Jan 3 – 9, 2027", "Jan 31 – Feb 6, 2027" or "Dec 28, 2026 – Jan 3, 2027" for the days from `start` up to (not including) `end`. */
export function rangeTitle(start, end) {
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1)
  const month = (d) => d.toLocaleDateString([], { month: 'short' })
  if (start.getFullYear() !== last.getFullYear()) return `${month(start)} ${start.getDate()}, ${start.getFullYear()} – ${month(last)} ${last.getDate()}, ${last.getFullYear()}`
  if (start.getMonth() !== last.getMonth()) return `${month(start)} ${start.getDate()} – ${month(last)} ${last.getDate()}, ${last.getFullYear()}`
  return `${month(start)} ${start.getDate()} – ${last.getDate()}, ${last.getFullYear()}`
}

export const monthTitle = (year, month) => new Date(year, month, 1).toLocaleDateString([], { month: 'long', year: 'numeric' })
export const dayTitle = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
}

// --- the form ---------------------------------------------------------------------------------------------------------------------------

/** A date-time box's value ("2027-02-04T19:00", local) for an instant. */
export function toLocalInput(value) {
  if (!value) return ''
  const d = new Date(value)
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
/** The instant (ISO text) a date-time box means, or '' when it is empty or not a date. */
export function fromLocalInput(text) {
  const d = new Date(text)
  return text && !Number.isNaN(d.getTime()) ? d.toISOString() : ''
}

/** A new event's form: tomorrow at 7 pm, once, with a reminder an hour before. */
export function blankForm(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 19, 0)
  return { id: null, title: '', kind: 'event', startsAt: toLocalInput(start), endsAt: '', repeatEvery: 0, repeatUntil: '', location: '', description: '', remindMinutes: 60 }
}

/** The form for changing an existing event. A repeating event is changed as a whole, so the form shows its first time. */
export function formFromEvent(e) {
  const first = e.firstStartsAt || e.startsAt
  const length = e.endsAt ? new Date(e.endsAt).getTime() - new Date(e.startsAt).getTime() : null
  return {
    id: e.id,
    title: e.title,
    kind: e.kind,
    startsAt: toLocalInput(first),
    endsAt: length != null ? toLocalInput(new Date(first).getTime() + length) : '',
    repeatEvery: e.repeatEvery || 0,
    repeatUntil: e.repeatUntil ? toLocalInput(e.repeatUntil).slice(0, 10) : '',
    location: e.location || '',
    description: e.description || '',
    remindMinutes: e.remindMinutes ?? 60,
  }
}

/** What the form sends. The last date of a repeating event is the end of that day. */
export function bodyFromForm(form) {
  const until = form.repeatEvery && form.repeatUntil ? fromLocalInput(`${form.repeatUntil}T23:59`) : ''
  return {
    title: form.title.trim(),
    kind: form.kind,
    description: form.description.trim(),
    location: form.location.trim(),
    startsAt: fromLocalInput(form.startsAt),
    endsAt: fromLocalInput(form.endsAt) || null,
    repeatEvery: Number(form.repeatEvery) || 0,
    repeatUntil: until || null,
    remindMinutes: Number(form.remindMinutes) || 0,
    tz: browserZone(),
  }
}
