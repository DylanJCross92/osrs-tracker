// The People block of the new statistics Overview, from the figures the current Summary reads (statsApi.home). Pure, so it is easy to test.
// It is the same wording and the same fair comparison as the Summary: the earlier stretch is counted only up to this time of day.
import { count, fmt, lastDays } from '../stats/statsFormat'

/** How one figure moved: `text` in per cent for the headline, `by` in people for the small ones. */
export function changeOf(now, before) {
  if (now === before) return { dir: 'flat', arrow: '●', said: '', text: 'Same', by: 'same' }
  const up = now > before
  const by = fmt(Math.abs(now - before))
  return { dir: up ? 'up' : 'down', arrow: up ? '▲' : '▼', said: up ? 'Up' : 'Down', text: before ? `${Math.round((Math.abs(now - before) / before) * 100) || '<1'}%` : by, by }
}

const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)

function periodOf({ key, title, now, before, accounts, accountsBefore, nowLabel, beforeLabel, foot, projected = null }) {
  const most = Math.max(1, now.people, before?.people || 0)
  const width = (n) => `${n ? Math.max(2, Math.round((n / most) * 100)) : 0}%`
  const stat = (label, n, was, { back = false, of = null } = {}) => ({ label, n, back, share: of == null ? null : pct(n, of), change: before ? changeOf(n, was) : null })
  return {
    key,
    title,
    now,
    before,
    foot,
    projected,
    change: before ? changeOf(now.people, before.people) : null,
    bars: before ? [{ label: nowLabel, n: now.people, width: width(now.people) }, { label: beforeLabel, n: before.people, width: width(before.people), before: true }] : [],
    stats: [
      stat('Returning', now.returning, before?.returning, { back: true, of: now.people }),
      stat('New', now.fresh, before?.fresh, { of: now.people }),
      stat('Signed in', now.signedIn, before?.signedIn, { of: now.people }),
      stat('Signed up', accounts, accountsBefore),
    ],
  }
}

/**
 * data: the Summary's figures ({ generatedAt, since, today, yesterday, yesterdayByNow, week, weekBeforeByNow, newAccounts }).
 * Returns the two periods, "Active today" and "Active this week". A comparison is only given once the records reach back that far.
 * `projected` on today is a guess at the day's total, from how much of yesterday had passed by this time of day (only with enough to go on).
 */
export function buildPeriods(data, now = Date.now()) {
  const reaches = (days) => !!data.since && data.since <= lastDays(days, now)[0]
  const time = new Date(data.generatedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day = reaches(2) ? data.yesterdayByNow : null
  const week = reaches(14) ? data.weekBeforeByNow : null
  const projected = day && data.yesterday && day.people >= 10 && data.today.people > 0 ? Math.round(data.today.people * (data.yesterday.people / day.people)) : null
  return [
    periodOf({ key: 'today', title: 'Active today', now: data.today, before: day, accounts: data.newAccounts.today, accountsBefore: data.newAccounts.yesterdayByNow, nowLabel: 'Today', beforeLabel: `Yesterday by ${time}`, foot: day ? `Yesterday ended at ${fmt(data.yesterday.people)}.` : 'No yesterday to compare with yet.', projected }),
    periodOf({ key: 'week', title: 'Active this week', now: data.week, before: week, accounts: data.newAccounts.week, accountsBefore: data.newAccounts.weekBeforeByNow, nowLabel: 'Last 7 days', beforeLabel: '7 days before', foot: week ? 'Both counted up to this time of day.' : 'No earlier week to compare with yet.' }),
  ]
}

/** The small print under the chart, as one string (spaces at the start of a template line are dropped, which ran sentences together). */
export function footnoteOf(data) {
  return [
    '"Returning" means they have been here on more than one day.',
    data.week.leftAtOnce && `${count(data.week.leftAtOnce, 'visit')} this week opened a page and left at once (usually link scanners) and are not counted.`,
    data.untrackedViews && `${count(data.untrackedViews, 'page view')} came from browsers that ask not to be tracked.`,
  ]
    .filter(Boolean)
    .join(' ')
}

/** The hour-by-hour bars, as heights in per cent of the busiest hour. hours: [{ at, people }]. */
export function hourBars(hours = []) {
  const most = Math.max(1, ...hours.map((h) => h.people))
  return hours.map((h) => ({ at: h.at, people: h.people, height: h.people ? `${Math.max(6, Math.round((h.people / most) * 100))}%` : '2px' }))
}
