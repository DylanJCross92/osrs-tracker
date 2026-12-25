// The Explore competitions list on the Clans page: the tabs, how far through a competition is, which skills are on, and the ones that are yours.
// Pure, so it can be tested without a page.
import { clockText } from '@/utils/competitionForm'

export const EXPLORE_TABS = [
  { key: 'live', label: 'Live' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'mine', label: 'Mine' },
]

/** The skill a competition is about ("Overall" for overall XP), from its skill or its label ("Mining XP"). */
export function skillOf(c) {
  if (c.isBingo) return 'Bingo'
  if (c.skill) return c.skill
  return String(c.label || 'Overall XP').replace(/ XP$/, '') || 'Overall'
}

/** How far through its window a competition is, 0 to 1: nothing before the start, everything once it has ended. */
export function progressOf(c, now = Date.now()) {
  const start = new Date(c.startsAt).getTime()
  const end = new Date(c.endsAt).getTime()
  if (!(end > start)) return 0
  return Math.min(Math.max((now - start) / (end - start), 0), 1)
}

/** The distinct skills in a list, in the order they first appear. */
export function skillsIn(list) {
  // A bingo is not about a skill, so it never adds a skill to filter by.
  return [...new Set(list.filter((c) => !c.isBingo).map(skillOf))]
}

/** The list narrowed to one skill ('' keeps everything). */
export function withSkill(list, skill) {
  return skill ? list.filter((c) => skillOf(c) === skill) : list
}

/** The line under a competition's timeline: how long is left, when it starts, or when it ended. */
export function whenText(c, now = Date.now()) {
  return clockText(c, now)
}

/**
 * The competitions the visitor is in, soonest to finish first: the open ones of the clans they belong to (with where they stand, when it
 * is known) and this week's race when their player is racing. `racer` is the lower case name of the player they have loaded, or ''.
 */
export function mineEntries(clans, weekly, racer = '') {
  const out = []
  for (const clan of clans || []) {
    for (const c of clan.competitions || []) {
      out.push({ id: c.id, title: c.title, label: c.label, skill: '', status: c.status, startsAt: c.startsAt, endsAt: c.endsAt, entrants: c.entrants, clan: { slug: clan.slug, name: clan.name }, my: c.my || null })
    }
  }
  // A clan's bingos that are on or about to start.
  for (const clan of clans || []) {
    for (const b of clan.bingos || []) {
      out.push({ id: b.id, isBingo: true, title: b.title, label: 'Bingo', skill: '', status: b.status, startsAt: b.startsAt, endsAt: b.endsAt, entrants: b.teams, size: b.size, leader: b.leader || null, clan: { slug: clan.slug, name: clan.name }, my: null })
    }
  }
  const cur = weekly?.current
  if (cur && racer && (weekly.members || []).includes(racer) && !out.some((c) => c.id === cur.id)) {
    const row = (weekly.top || []).find((r) => r.username.toLowerCase() === racer)
    out.push({ id: cur.id, title: cur.title, label: 'Overall XP', skill: '', status: cur.status, startsAt: cur.startsAt, endsAt: cur.endsAt, entrants: cur.entrants, clan: { slug: weekly.clan.slug, name: weekly.clan.name }, official: true, my: row ? { displayName: row.displayName, rank: row.rank, gain: row.gain, of: cur.entrants } : null })
  }
  // Running ones first (the soonest to end), then the ones about to start.
  return out.sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || new Date(a.status === 'running' ? a.endsAt : a.startsAt) - new Date(b.status === 'running' ? b.endsAt : b.startsAt))
}

/** The tab to open on: Live when something is on, then Upcoming, then Completed; the visitor's own come first when they are in one. */
export function firstTab(counts) {
  if (counts.mine > 0 && counts.live === 0) return 'mine'
  return ['live', 'upcoming', 'completed'].find((k) => counts[k] > 0) || 'live'
}
