// Which kinds of shared content bring people in, and how much those people do afterwards (the top of the owner's Sharing report). Pure (no
// database), so the counting is easy to test. See services/shareDrivers.service.js for where the rows come from.

import { silentVisitor } from './journeys.js'
import { KIND_LABELS, KINDS, SHARE_METHODS } from './shareStats.js'
import { SHARE_EVENT_KINDS } from './statsHome.js'

// The `method` a share button sends when something was really shared (see METHOD_GROUP in the app's shareEvents.js). These events are always a share.
const SHARED_BY = new Set(['copy_link', 'copy_message', 'live', 'snapshot', 'download', 'download_image', 'copy_image', 'x', 'reddit', 'native'])
const LINK_EVENTS = new Set(['calc_share', 'compare_share_copy', 'shared_plan_link_copied'])
export const SHARE_EVENT_NAMES = Object.keys(SHARE_EVENT_KINDS)

/** The kind of thing an event shared ('wrapped'), or '' when the event is not a share. */
export function sharedKindOf(name, method) {
  const kind = SHARE_EVENT_KINDS[name]
  if (!kind) return ''
  return LINK_EVENTS.has(name) || SHARED_BY.has(method) ? kind : ''
}

const median = (values) => {
  if (!values.length) return 0
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)
}

// How a group of new people behaved. Someone who first came today has had no chance to come back, so they are not in "came back".
function activity(people) {
  const eligible = people.filter((p) => p.eligible)
  const pages = people.reduce((n, p) => n + p.pages, 0)
  return {
    fresh: people.length,
    signups: people.filter((p) => p.signedUp).length,
    claimed: people.filter((p) => p.claimed).length,
    sharedOn: people.filter((p) => p.shared).length,
    cameBack: { n: eligible.filter((p) => p.back).length, of: eligible.length },
    pages: people.length ? Math.round((pages / people.length) * 10) / 10 : 0,
    ms: median(people.map((p) => p.ms)),
  }
}

/**
 * - people: one row per person who either first came to the site in the range or opened a shared link in it:
 *   { pk, kind (of the first shared link they opened in the range, null for none), fresh, first, last, interacted, pages, ms, back, eligible, shared, signedUp, claimed },
 *   where pages, ms, back and shared cover what they did from that link onwards.
 * - shareEvents: [{ pk (null when the browser cannot be told apart), name, method, n }] within the range.
 * - shareRows: [{ kind, detail (link, image or social), n }], the site's own tally of shares within the range.
 * - activeDays: Map(pk -> different days on the site within the range), for the people who shared.
 * - labels: the chart points of the range (days, or hours), oldest first. people and shareEvents carry the `bucket` they fall in, and the result's
 *   `daily` has one point per label: how many people shared, how many opened a shared link and how many of those were new.
 * A person is credited to one kind only, the first shared link they opened, so the rows never count anyone twice.
 */
export function summarizeDrivers({ people = [], shareEvents = [], shareRows = [], activeDays = new Map(), shipAt = null, labels = [] }) {
  const rows = new Map(KINDS.map((kind) => [kind, { kind, label: KIND_LABELS[kind], shares: 0, methods: { link: 0, image: 0, social: 0 }, who: new Set(), people: [] }]))
  for (const r of shareRows) {
    const row = rows.get(r.kind)
    if (!row || !SHARE_METHODS.includes(r.detail)) continue
    const n = Number(r.n) || 0
    row.shares += n
    row.methods[r.detail] += n
  }
  const everySharer = new Set()
  const sharersBy = new Map()
  for (const e of shareEvents) {
    const row = rows.get(sharedKindOf(e.name, e.method))
    if (!row || !e.pk) continue
    row.who.add(e.pk)
    everySharer.add(e.pk)
    if (e.bucket) sharersBy.set(e.bucket, (sharersBy.get(e.bucket) || new Set()).add(e.pk))
  }
  const real = people.filter((p) => !silentVisitor({ interacted: p.interacted, first: p.first, last: p.last, shipAt, kind: p.pk.startsWith('a:') ? 'account' : 'visitor' }))
  const others = []
  const arrivals = new Map()
  for (const p of real) {
    if (p.kind == null) {
      if (p.fresh) others.push(p)
    } else {
      rows.get(p.kind)?.people.push(p)
      if (p.bucket) {
        const a = arrivals.get(p.bucket) || { visitors: 0, fresh: 0 }
        a.visitors++
        if (p.fresh) a.fresh++
        arrivals.set(p.bucket, a)
      }
    }
  }
  const kinds = [...rows.values()]
    .filter((r) => r.shares || r.who.size || r.people.length)
    .map(({ who, people: list, ...r }) => {
      const days = [...who].reduce((n, pk) => n + (activeDays.get(pk) || 0), 0)
      return {
        ...r,
        sharers: who.size,
        sharerDays: who.size ? Math.round((days / who.size) * 10) / 10 : 0,
        visitors: list.length,
        ...activity(list.filter((p) => p.fresh)),
      }
    })
    .sort((a, b) => b.fresh - a.fresh || b.visitors - a.visitors || b.shares - a.shares || a.label.localeCompare(b.label))
  const sum = (key) => kinds.reduce((n, k) => n + k[key], 0)
  const viaShares = real.filter((p) => p.kind != null && rows.has(p.kind))
  return {
    totals: { sharers: everySharer.size, shares: sum('shares'), visitors: sum('visitors'), fresh: sum('fresh'), signups: sum('signups'), claimed: sum('claimed') },
    kinds,
    // The new people who came through any shared link, to set beside the ones who did not (`others`).
    all: activity(viaShares.filter((p) => p.fresh)),
    others: activity(others),
    daily: labels.map((day) => ({ day, sharers: sharersBy.get(day)?.size || 0, visitors: arrivals.get(day)?.visitors || 0, fresh: arrivals.get(day)?.fresh || 0 })),
  }
}
