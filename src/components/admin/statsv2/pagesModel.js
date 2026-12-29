import { areaLabel, duration } from '../stats/statsFormat'

// Fewer views than this make a share or a typical time on a page mean very little.
export const ENOUGH = 10

/** A page's plain name: its first part, "/player/:username" is "Player profiles"-like (the area), "/" is Home. */
export const pageName = (path) => areaLabel(String(path || '').split('/')[1] || 'home')

export const pct = (n) => `${n > 0 && n < 0.01 ? '<1' : Math.round((Number(n) || 0) * 100)}%`

/** True when the page has been opened enough times for its shares and typical time to be worth reading. */
export const enough = (p) => (p?.use?.followed || 0) >= ENOUGH

/** The orders the pages list can be in. The ones other than views push pages with too few views to the bottom. */
export const SORTS = [
  { value: 'views', label: 'Most viewed' },
  { value: 'acted', label: 'Most used' },
  { value: 'ms', label: 'Longest time' },
  { value: 'cameBack', label: 'Most came back' },
]

export function sortPages(pages, key) {
  if (key === 'views') return pages
  const score = (p) => (enough(p) ? (p.use[key] ?? -1) : -2)
  return [...pages].sort((a, b) => score(b) - score(a) || b.views - a.views)
}

/** The three figures that only mean something with enough views, in words (a phone has no room for their columns). */
export function figuresOf(p) {
  if (!enough(p)) return ''
  return [`${pct(p.use.acted)} used it`, p.use.ms ? duration(p.use.ms) : '', p.use.cameBack != null ? `${pct(p.use.cameBack)} came back` : ''].filter(Boolean).join(' · ')
}

/** Only the days (or hours) a page was opened, newest first. */
export const daysOf = (p, labels) => labels.map((label, i) => ({ label, views: p.daily[i], people: p.dailyPeople[i] })).filter((d) => d.views).reverse()
