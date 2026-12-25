import { gainText } from './competitions.js'

// What a clan's Activity tab shows, worked out from things the site already records: members' milestones and competitions. Pure (no database,
// no clock unless passed) so it can be tested on its own.

export const FEED_DAYS = 30
export const FEED_LIMIT = 40
const HOUR = 3_600_000

/** A milestone worth putting in front of a whole clan: a 99, 100m or more in a skill, or one of the big overall marks. */
export function isNotableMilestone(m) {
  const v = Number(m.value)
  return (
    (m.milestone_type === 'skill_level' && v === 99) ||
    (m.milestone_type === 'skill_xp' && v >= 100_000_000) ||
    (m.milestone_type === 'total_level' && v >= 1500) ||
    (m.milestone_type === 'total_xp' && v >= 100_000_000)
  )
}

/**
 * Feed items from milestone rows ({ player_id, milestone_type, skill, value, occurred_at, occurred_after }). Only what TickGains saw happen: when
 * the check before it is days old the real moment is only somewhere in that gap, so it is left out (the same rule as the Discover page).
 * `people` maps player_id to { username, displayName }; `titles` maps "type|skill|value" to the achievement's title.
 */
export function milestoneItems(rows, people, titles) {
  const out = []
  for (const m of rows) {
    const who = people.get(m.player_id)
    const title = titles.get(`${m.milestone_type}|${m.skill || ''}|${Number(m.value)}`)
    if (!who || !title || !m.occurred_at || !isNotableMilestone(m)) continue
    if (m.occurred_after && new Date(m.occurred_at) - new Date(m.occurred_after) > 48 * HOUR) continue
    out.push({ kind: 'milestone', at: new Date(m.occurred_at).toISOString(), player: who, title, skill: m.skill || null })
  }
  return out
}

/** Feed items for the competitions a clan ran: one when it started and, once over, one for who won. `list` is listClanCompetitions' shape. */
export function competitionItems(list, now = Date.now()) {
  const out = []
  for (const c of list) {
    const ref = { id: c.id, title: c.title, metric: c.metric, skill: c.skill }
    if (c.status !== 'scheduled' && new Date(c.startsAt).getTime() <= now) out.push({ kind: 'competition_started', at: new Date(c.startsAt).toISOString(), competition: ref, entrants: c.entrants })
    if (c.status === 'finished') {
      const w = c.winners?.[0]
      out.push({
        kind: 'competition_finished',
        at: new Date(c.endsAt).toISOString(),
        competition: ref,
        entrants: c.entrants,
        winner: w ? { username: w.username, displayName: w.displayName, text: gainText(c, w.gain) } : null,
      })
    }
  }
  return out
}

/** Feed items for finished bingos with a winner. `list` is listClanBingo's shape. */
export function bingoItems(list) {
  return list
    .filter((b) => b.status === 'finished' && b.leader)
    .map((b) => ({ kind: 'bingo_finished', at: new Date(b.finishedAt || b.endsAt).toISOString(), bingo: { id: b.id, title: b.title }, winner: { name: b.leader.name, tiles: b.leader.tiles, blackout: b.leader.blackout, total: b.tilesTotal } }))
}

/** Newest first, only the last `days` days, at most `limit` items. */
export function mergeFeed(items, { now = Date.now(), days = FEED_DAYS, limit = FEED_LIMIT } = {}) {
  const since = now - days * 24 * HOUR
  return items
    .filter((i) => new Date(i.at).getTime() >= since && new Date(i.at).getTime() <= now + HOUR)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, limit)
}

// --- records ------------------------------------------------------------------------------------------------------------------

/** What each personal record is called for a clan, and in what order they are listed. */
export const CLAN_RECORDS = [
  { key: 'best-day', title: 'Biggest day', unit: 'xp' },
  { key: 'best-week', title: 'Biggest week', unit: 'xp' },
  { key: 'longest-streak', title: 'Longest streak', unit: 'days' },
]

/**
 * The best of every member's personal records. `byPlayer` is a list of { who: { username, displayName }, records } where records come from
 * computeRecords. A record still locked (not enough history) is skipped. Ties go to whoever set it first.
 */
export function bestPersonalRecords(byPlayer) {
  const out = []
  for (const def of CLAN_RECORDS) {
    let top = null
    for (const p of byPlayer) {
      const r = (p.records || []).find((x) => x.key === def.key && !x.locked && x.value > 0)
      if (!r) continue
      if (!top || r.value > top.value || (r.value === top.value && String(r.end) < String(top.end))) top = { ...r, who: p.who }
    }
    if (top) out.push({ key: def.key, title: def.title, unit: def.unit, value: top.value, holder: top.who, start: top.start || null, end: top.end || null })
  }
  return out
}

/**
 * Records that come from the clan's own history: who has won the most competitions, who has the most 99s, and the biggest competition it ran.
 * `competitions` is listClanCompetitions' shape; `ninetyNines` is [{ username, displayName, count }].
 */
export function clanHistoryRecords(competitions, ninetyNines) {
  const out = []
  const wins = new Map()
  for (const c of competitions) {
    if (c.status !== 'finished') continue
    for (const w of c.winners || []) {
      const cur = wins.get(w.username) || { username: w.username, displayName: w.displayName, count: 0 }
      cur.count++
      wins.set(w.username, cur)
    }
  }
  const topWinner = [...wins.values()].sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))[0]
  if (topWinner) out.push({ key: 'most-wins', title: 'Most competition wins', unit: 'wins', value: topWinner.count, holder: { username: topWinner.username, displayName: topWinner.displayName } })
  const top99 = [...(ninetyNines || [])].sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))[0]
  if (top99 && top99.count > 0) out.push({ key: 'most-99s', title: 'Most 99s', unit: 'skills', value: top99.count, holder: { username: top99.username, displayName: top99.displayName } })
  const biggest = [...competitions].filter((c) => c.status !== 'scheduled').sort((a, b) => (b.entrants || 0) - (a.entrants || 0))[0]
  if (biggest && biggest.entrants > 1) out.push({ key: 'biggest-competition', title: 'Biggest competition', unit: 'players', value: biggest.entrants, competition: { id: biggest.id, title: biggest.title } })
  return out
}
