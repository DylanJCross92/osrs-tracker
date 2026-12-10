// The time range picked on the owner's statistics pages. A range of 1 day means the last 24 hours, counted an hour at a time (this hour
// and the 23 before it); longer ranges are whole Eastern days (utils/statsDay.js). A "bucket" is one point of a chart: an hour
// ('YYYY-MM-DDTHH', Eastern) in the first case, a day ('YYYY-MM-DD') in the others.
import { addDays } from './dates.js'
import { SQL_STATS_TODAY, STATS_TZ, sqlStatsDay } from './statsDay.js'

export const HOURS = 24
export const isHourly = (days) => Number(days) === 1

/** SQL for the moment the last 24 hours begin: the start of the hour 23 hours ago. */
export const SQL_HOUR_START = `(date_trunc('hour', now()) - interval '23 hours')`

/** SQL for the hour label of a timestamp. */
export const sqlStatsHour = (ts) => `to_char((${ts}) AT TIME ZONE '${STATS_TZ}', 'YYYY-MM-DD"T"HH24')`

/** SQL for the bucket a row belongs to. `day` is the row's own statistics day when it has one (events.day). */
export const sqlBucket = (days, ts, day) => (isHourly(days) ? sqlStatsHour(ts) : `${day || sqlStatsDay(ts)}::text`)

/** SQL condition for "inside the range", where parameter $n holds the number of days. It names $n either way, so the parameters never change. */
export const sqlSince = (days, ts, day, n = 1) =>
  isHourly(days) ? `${ts} >= ${SQL_HOUR_START} AND $${n}::int = 1` : `${day || sqlStatsDay(ts)} > ${SQL_STATS_TODAY} - $${n}::int`

const hourFmt = new Intl.DateTimeFormat('en-CA', { timeZone: STATS_TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })

/** The hour label of an instant. */
export function statsHour(date = Date.now()) {
  const p = Object.fromEntries(hourFmt.formatToParts(new Date(date)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}`
}

/** The last `count` hour labels, oldest first, ending with the hour `now` is in. */
export const lastHours = (count = HOURS, now = Date.now()) => Array.from({ length: count }, (_, i) => statsHour(new Date(now).getTime() - (count - 1 - i) * 3_600_000))

/** The chart points of a range, oldest first: 24 hours, or `days` days ending `today`. */
export const bucketLabels = (days, today, now = Date.now()) => (isHourly(days) ? lastHours(HOURS, now) : Array.from({ length: days }, (_, i) => addDays(today, i - (days - 1))))
