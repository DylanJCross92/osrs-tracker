// What the Visitors list shows for each person, worked out from the server's visitor lines. Pure, so it is easy to test.
import { areaLabel, duration, fmt } from '../stats/statsFormat'
import { activityLevel, cameFromShort } from '../stats/home/visitorFacts'
import { originPlace } from '@/utils/visitOrigin'

/** "Came from Reddit", "Came directly", or the shared link they opened ('' when it was not kept). */
export function fromText(v) {
  const place = originPlace(v.source, v.referrer, v.tag)
  const link = v.link ? `a ${v.link.kind.toLowerCase()} link${v.link.item ? ` (${v.link.item})` : ''}` : ''
  if (place) return `Came from ${place}${link ? `, through ${link}` : ''}`
  if (link) return `Came through ${link}`
  return v.source ? 'Came directly' : ''
}

// The kinds of place a visitor can have come from. The server names the site ('Google', 'Reddit'); these group those names, and a shared link wins over
// the site it was opened from.
export const ORIGINS = [
  { key: 'search', label: 'Search', sites: ['Google', 'Bing', 'DuckDuckGo'], hint: 'Organic search results' },
  { key: 'direct', label: 'Direct', sites: ['Direct or app'], hint: 'Typed the address, a bookmark or an app' },
  { key: 'shared', label: 'Shared link', sites: [], hint: 'Opened a link or picture someone shared from the site' },
  { key: 'social', label: 'Social and chat', sites: ['Discord', 'X / Twitter', 'Reddit', 'Facebook', 'Instagram', 'TikTok', 'YouTube', 'Twitch'], hint: 'Discord, Reddit, X, video sites and the like' },
  { key: 'ai', label: 'AI assistants', sites: ['ChatGPT', 'Perplexity', 'Claude', 'Gemini', 'Copilot'], hint: 'Sent by an AI assistant' },
  { key: 'sites', label: 'Other sites', sites: ['OSRS Wiki', 'Other sites'], hint: 'The OSRS Wiki, blogs and other websites' },
  { key: 'unknown', label: 'Not recorded', sites: [], hint: 'Their first visit was before the site kept where people came from' },
]

/** The kind of place this visitor came from: one of ORIGINS' keys. */
export function originKey(v) {
  if (v.link) return 'shared'
  if (!v.source) return 'unknown'
  return ORIGINS.find((o) => o.sites.includes(v.source))?.key || 'sites'
}

/** Counts for the origin chips, most common first within the fixed order. */
export const originCounts = (list) => {
  const out = Object.fromEntries(ORIGINS.map((o) => [o.key, 0]))
  for (const v of list) out[originKey(v)]++
  return out
}

/** The row's words: where from, where they spent the most time, the newest thing they did, and how active they were (0 to 4 for the meter). */
export function visitorRow(v) {
  const top = v.time?.[0]
  const first = v.areas?.[0]
  const where = top ? `${areaLabel(top.area)} · ${duration(top.secs * 1000)}` : first ? areaLabel(first.area) : 'No page views'
  const latest = v.latest ? `${v.latest.label}${v.latest.about?.length ? `: ${v.latest.about.join(', ')}` : ''}` : v.lastArea ? `Looked at ${areaLabel(v.lastArea)}` : 'Nothing yet'
  const steps = Number(v.events) || 0
  const level = activityLevel(steps)
  const key = originKey(v)
  const from = cameFromShort(fromText(v)) || 'Not recorded'
  return {
    originKey: key,
    origin: ORIGINS.find((o) => o.key === key).label,
    // The site or link behind the kind ('Google', 'reddit.com, through a record link (Zezima)'); nothing more to say for direct visits.
    detail: key === 'direct' || key === 'unknown' ? '' : from,
    from,
    where,
    more: v.time?.[1] ? `then ${areaLabel(v.time[1].area)} · ${duration(v.time[1].secs * 1000)}` : '',
    latest,
    isAction: !!v.latest,
    active: [`${fmt(steps)} ${steps === 1 ? 'step' : 'steps'}`, v.activeSecs ? `${duration(v.activeSecs * 1000)} on the site` : ''].filter(Boolean).join(' · '),
    level,
    meter: { 'Just looking': 1, Browsing: 2, Active: 3, 'Very active': 4 }[level],
    steps: `${fmt(steps)} ${steps === 1 ? 'step' : 'steps'}`,
    tag: v.returning ? `Returning · ${v.daysEver} days` : 'New',
    days: `Returning · ${v.daysEver}d`,
  }
}

export const FILTERS = [
  { key: 'all', label: 'All', keep: () => true },
  { key: 'returning', label: 'Returning', keep: (v) => v.returning },
  { key: 'new', label: 'New', keep: (v) => !v.returning },
  { key: 'account', label: 'Signed in', keep: (v) => v.kind === 'account' },
]

/** Counts for the filter chips. */
export const filterCounts = (list) => Object.fromEntries(FILTERS.map((f) => [f.key, list.filter(f.keep).length]))

/** Sorts a copy: 'recent' (newest first, as the server sends them) or 'active' (most steps first, newest as the tie-break). */
export function sortVisitors(list, by) {
  const out = [...list]
  if (by === 'active') out.sort((a, b) => (b.events || 0) - (a.events || 0) || new Date(b.last) - new Date(a.last))
  else out.sort((a, b) => new Date(b.last) - new Date(a.last))
  return out
}
