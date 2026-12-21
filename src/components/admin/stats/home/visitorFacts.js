import { areaLabel, duration, fmt } from '../statsFormat'
import { describeEvent } from '@/utils/describeEvent'

// The few things worth knowing about a visitor at a glance (the Summary tab's list and the panel that opens from it): where they came from, where
// they spent the most time, the newest thing they did, and how active they are. Each is { key, label, text }.

/** How busy a visitor was, from how many steps they took: a word for the list, so a glance tells the quiet ones from the busy ones. */
export function activityLevel(steps) {
  const n = Number(steps) || 0
  if (n >= 100) return 'Very active'
  if (n >= 25) return 'Active'
  if (n >= 5) return 'Browsing'
  return 'Just looking'
}

/** "Reddit", "Direct", or what the page says when they came from a shared link ('' when it was not kept). `fromText` is the page's "Came from ..." line. */
export const cameFromShort = (fromText) => String(fromText || '').replace(/^Came from /, '').replace(/^Came directly$/, 'Directly').replace(/^Came through /, 'Through ')

export function visitorFacts(v, fromText = '') {
  const top = v.time?.[0]
  const first = v.areas?.[0]
  const most = top
    ? `${areaLabel(top.area)} \u00b7 ${duration(top.secs * 1000)}`
    : first
      ? `${areaLabel(first.area)}${first.n > 1 ? ` \u00b7 ${fmt(first.n)} views` : ''}`
      : 'No page views'
  const next = v.time?.[1]
  const latest = v.latest
    ? `${v.latest.label}${v.latest.about?.length ? `: ${v.latest.about.join(', ')}` : ''}`
    : v.lastArea
      ? `Last on ${areaLabel(v.lastArea)}`
      : 'Nothing yet'
  const active = [fmt(v.events || 0) + (Number(v.events) === 1 ? ' step' : ' steps'), v.activeSecs ? `${duration(v.activeSecs * 1000)} on the site` : ''].filter(Boolean).join(' \u00b7 ')
  return [
    { key: 'from', label: 'Came from', text: cameFromShort(fromText) || 'Not recorded' },
    { key: 'most', label: 'Most time on', text: most, more: next ? `${areaLabel(next.area)} \u00b7 ${duration(next.secs * 1000)}` : '' },
    { key: 'latest', label: 'Latest', text: latest },
    { key: 'active', label: activityLevel(v.events), text: active, level: true },
  ]
}

// A step that matched a search, as words.
export function stepText(step) {
  const e = describeEvent(step.name, step.props)
  return `${e.text}${e.detail ? ` ${e.detail}` : ''}`
}
