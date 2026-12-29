// The key of everyone who cannot be told apart (Do Not Track and the like); there is no one visitor to open for it.
const ANON = 'n:anon'

/** "12s ago", "3 min ago": how long ago, to the second for the first minute (the live page ticks every second). */
export function shortAgo(iso, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}

/** The minute-by-minute bars: a height for each, the busiest minute full height, quiet minutes a thin line. */
export function liveBars(minutes = []) {
  const most = Math.max(1, ...minutes.map((m) => m.people))
  return minutes.map((m) => ({ at: m.at, people: m.people, height: m.people ? `${Math.max(8, Math.round((m.people / most) * 100))}%` : '2px' }))
}

/** A person here counts as on the site for this long after their last sign of life. */
export const HERE_MS = 2 * 60_000

/** The people list as rows: who, where, the last thing they did, and when. `describe` is describeEvent. */
export function livePeople(people = [], now = Date.now(), describe) {
  return people.map((p) => {
    const last = p.recent[0]
    const said = last ? describe(last.name, last.props) : null
    return {
      key: p.key,
      label: p.label,
      sub: p.sub,
      page: p.page,
      here: now - new Date(p.last).getTime() <= HERE_MS,
      did: said ? [said.text, said.detail].filter(Boolean).join(' ') : p.events ? 'Just looking at pages' : 'Still connected, nothing opened lately',
      when: shortAgo(p.last, now),
      to: p.key === ANON ? null : { path: '/admin/stats', query: { s: 'visitors', v: p.key } },
    }
  })
}

/** The feed as lines: who did what. `describe` is describeEvent. */
export function liveFeed(feed = [], describe) {
  return feed.map((f) => {
    const said = describe(f.name, f.props)
    return { at: f.at, key: f.key, who: f.label || 'Someone', text: said.kind === 'page' ? `opened ${said.detail}` : said.text, detail: said.kind === 'page' ? '' : said.detail }
  })
}
