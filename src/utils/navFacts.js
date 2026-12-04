// The one live thing shown beside a header dropdown's pages. Pure: each takes what was read from the server and returns
// { label, big, short, text, link: { label, to } }, or null when there is nothing worth showing. `short` stands alone, for the
// narrow-screen dropdown where there is no label or sentence around it.
import { formatXp } from '@/utils/osrsSkills'

const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

export function discoverFact(glance) {
  if (!glance) return null
  const label = 'At the campfires today'
  const fire = glance.fires?.[0]
  if (!glance.players || !fire) return { label, big: 'All quiet', short: 'All quiet at the fires', text: 'The first XP of the day lights the first fire.', link: { label: 'See the campfires', to: { name: 'campfires' } } }
  return { label, big: plural(glance.players, 'player'), short: `${plural(glance.players, 'player')} at the fires`, text: `The biggest fire is ${fire.skill}.`, link: { label: 'Warm your hands', to: { name: 'campfires', params: { skill: fire.skill.toLowerCase() } } } }
}

/** '3 days', '5 hours', '20 minutes' until a time, rounded down; '' once it has passed. */
export function timeUntil(iso, now = Date.now()) {
  const ms = new Date(iso).getTime() - now
  if (!(ms > 0)) return ''
  if (ms >= 86_400_000) return plural(Math.floor(ms / 86_400_000), 'day')
  if (ms >= 3_600_000) return plural(Math.floor(ms / 3_600_000), 'hour')
  return plural(Math.max(1, Math.floor(ms / 60_000)), 'minute')
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`

export function clansFact(weekly, me = '', now = Date.now()) {
  const race = weekly?.current
  if (!race) return null
  const running = race.status === 'running'
  const left = timeUntil(running ? race.endsAt : race.startsAt, now)
  if (!left) return null
  const who = String(me || '').toLowerCase()
  const mine = who && (weekly.top || []).find((t) => t.username?.toLowerCase() === who)
  const leader = (weekly.top || []).find((t) => t.gain > 0)
  let text
  if (!running) text = 'Join now and you are in from the first minute.'
  else if (mine && mine.gain > 0) text = `You are ${ordinal(mine.rank)} with +${formatXp(mine.gain)} XP.`
  else if (who && (weekly.members || []).includes(who)) text = leader ? `You are in. ${leader.displayName} leads with +${formatXp(leader.gain)} XP.` : 'You are in. Nobody has scored yet.'
  else text = leader ? `${leader.displayName} leads with +${formatXp(leader.gain)} XP.` : 'Nobody has scored yet.'
  const big = running ? `${left} left` : `Starts in ${left}`
  return { label: 'This week’s race', big, short: running ? `Race: ${big}` : `Race starts in ${left}`, text, link: { label: 'See the standings', to: { name: 'competition', params: { id: race.id } } } }
}

export function planFact(line) {
  const label = 'Your next level'
  if (!line) return { label, big: 'Who are you?', short: 'Find your next level', text: 'Tell the home page your RuneScape name and your next level shows here.', link: { label: 'Go to Home', to: { name: 'players' } } }
  return { label, big: `${line.next} ${line.skill}`, short: `Next: ${line.next} ${line.skill}`, text: `${line.toGo.toLocaleString('en-US')} XP to go for ${line.displayName}.`, link: { label: 'Plan the road there', to: { name: 'planner', query: { u: line.username } } } }
}

// A day's price change, in percent, big enough to mention.
export const MOVED_PCT = 5

/** `watched` is how many items are on the list, `rows` their prices (see utils/geFormat.js). */
export function marketFact(watched, rows = []) {
  const label = 'On your watch list'
  const link = { label: 'Check prices', to: { name: 'items' } }
  if (!watched) return { label, big: 'Nothing yet', short: 'Start a watch list', text: 'Open any item and press Watch to follow its price.', link }
  if (!rows.length) return null
  const moved = rows.filter((r) => Math.abs(Number(r.change1) || 0) >= MOVED_PCT).length
  const text = moved ? `${moved} moved ${MOVED_PCT}% or more today.` : `None moved ${MOVED_PCT}% or more today.`
  return { label, big: plural(watched, 'item'), short: `Watching ${plural(watched, 'item')}`, text, link }
}
