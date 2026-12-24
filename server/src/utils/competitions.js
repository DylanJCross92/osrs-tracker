import { plain } from './clans.js'
import { formatXp } from './format.js'
import { isBoss } from './wrappedActivities.js'

// Scoring and validation for clan competitions. A competition is "who gained the most between two moments": XP in one skill or overall, or
// the score in one hiscores activity (a boss's kills, a clue tier, a minigame). Everything here is pure: the database and the hiscores are handled
// by the service.
export const MIN_HOURS = 1
export const MAX_DAYS = 60
export const MAX_AHEAD_DAYS = 90
export const TITLE_MAX = 60
// Someone who joins within this long of the start is treated as there from the beginning.
export const LATE_GRACE_MS = 5 * 60_000
// If the hiscores cannot be reached when a competition ends, final numbers are taken as soon as they can be, up to this long
// after the end; past it the best numbers on hand are used.
export const FINALIZE_DEADLINE_MS = 30 * 60_000

export const METRICS = ['skill_xp', 'overall_xp', 'activity']
// Scores that are not a count that goes up (a rank, or points that belong to a seasonal game mode) cannot be raced.
const NOT_RACEABLE = ['League Points', 'Deadman Points', 'Grid Points', 'LMS - Rank', 'PvP Arena - Rank']
export const ACTIVITY_NAME_MAX = 80
/** Whether a hiscores activity can be the measure of a competition. */
export const isRaceableActivity = (name) => typeof name === 'string' && name.length > 0 && name.length <= ACTIVITY_NAME_MAX && !NOT_RACEABLE.includes(name)
export const isActivityMetric = (c) => c?.metric === 'activity'
const isClue = (name) => name.startsWith('Clue Scrolls')
const HOUR = 3_600_000
const DAY = 24 * HOUR

/**
 * The number a competition counts, from a snapshot-shaped object ({ overallXp, skills: { Mining: { xp } }, activities: { Zulrah: [score, rank] } }): XP,
 * or an activity's score. The hiscores leave an activity out until the player has a score in it, so a missing one is 0.
 */
export function metricValue(metric, skill, snap) {
  if (!snap) return null
  if (metric === 'activity') {
    if (!snap.activities || typeof snap.activities !== 'object') return null
    const score = Number(snap.activities[skill]?.[0])
    return Number.isFinite(score) && score >= 0 ? Math.floor(score) : 0
  }
  if (metric === 'overall_xp') return Number.isFinite(Number(snap.overallXp)) ? Number(snap.overallXp) : null
  const xp = Number(snap.skills?.[skill]?.xp)
  // A skill the hiscores leave out (unranked) has gained nothing yet.
  return Number.isFinite(xp) && xp >= 0 ? xp : 0
}

/**
 * XP gained in each skill between two snapshots' skills ({ Mining: { xp } }): only the skills that gained, as { Mining: 123 }. Null when either
 * is missing (a start that was never taken), so a missing start is never read as "gained everything". Overall is left out (it is the sum).
 */
export function skillGainsBetween(startSkills, endSkills) {
  if (!startSkills || !endSkills) return null
  const out = {}
  for (const [name, skill] of Object.entries(endSkills)) {
    if (name === 'Overall') continue
    const now = Number(skill?.xp)
    const was = Number(startSkills[name]?.xp ?? now)
    if (Number.isFinite(now) && Number.isFinite(was) && now > was) out[name] = now - was
  }
  return out
}

/**
 * Checks a new competition's body. Returns { ok: true, value: { title, metric, skill, startsAt, endsAt } } (dates as Date) or
 * { ok: false, error }. A start in the recent past means "now"; the end must be at least an hour later and within 60 days.
 */
export function cleanCompetitionInput(body, skillNames, now = new Date(), activityNames = null) {
  const title = plain(body?.title, TITLE_MAX)
  if (title.length < 3) return { ok: false, error: 'Give the competition a title of at least 3 characters.' }
  const metric = body?.metric
  if (!METRICS.includes(metric)) return { ok: false, error: 'Choose what is being measured.' }
  let skill = ''
  if (metric === 'skill_xp') {
    skill = typeof body?.skill === 'string' ? body.skill : ''
    if (!skillNames.includes(skill) || skill === 'Overall') return { ok: false, error: 'Choose a skill.' }
  }
  if (metric === 'activity') {
    // The activity's hiscores name goes in the skill column.
    skill = typeof body?.activity === 'string' ? body.activity.trim() : ''
    if (!isRaceableActivity(skill) || (activityNames && !activityNames.includes(skill))) return { ok: false, error: 'Choose a boss or activity from the list.' }
  }
  if (typeof body?.startsAt !== 'string' || typeof body?.endsAt !== 'string') return { ok: false, error: 'Choose a start and an end time.' }
  let startsAt = new Date(body.startsAt)
  const endsAt = new Date(body.endsAt)
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return { ok: false, error: 'Those times were not understood.' }
  if (startsAt.getTime() < now.getTime() - 5 * 60_000) return { ok: false, error: 'The start has already passed. Pick a time from now on.' }
  if (startsAt < now) startsAt = new Date(now)
  if (startsAt.getTime() > now.getTime() + MAX_AHEAD_DAYS * DAY) return { ok: false, error: `Start within the next ${MAX_AHEAD_DAYS} days.` }
  if (endsAt.getTime() - startsAt.getTime() < MIN_HOURS * HOUR) return { ok: false, error: `A competition has to run for at least ${MIN_HOURS} hour.` }
  if (endsAt.getTime() - startsAt.getTime() > MAX_DAYS * DAY) return { ok: false, error: `A competition can run for at most ${MAX_DAYS} days.` }
  return { ok: true, value: { title, metric, skill, startsAt, endsAt } }
}

/** Where a competition is by the clock: 'scheduled', 'running' or 'ended'. */
export function competitionPhase(c, now = Date.now()) {
  if (now < new Date(c.startsAt).getTime()) return 'scheduled'
  return now < new Date(c.endsAt).getTime() ? 'running' : 'ended'
}

/**
 * Where a player's count starts in a competition that is already running (a late joiner, or anyone whose start could not be taken on time), from
 * snapshots TickGains already holds. `before` is their newest snapshot at or before the start, `after` their first one past it, each
 * { capturedAt, value } (value in the competition's metric); either can be missing.
 * - Nothing from before the start: null, so the start is taken from a fresh check, as it always was.
 * - Nothing since (their newest snapshot is from before the start), or the same number on both sides: they gained nothing across the start, so the
 *   number at the start is known exactly, and everything they gained since counts.
 * - A higher number after: some of that gain came before the start and some after, and the snapshots cannot say how much. Only what is shown to be
 *   after the start counts, so the count starts from the first snapshot past it. Nothing is ever counted that cannot be shown to be after the start.
 */
export function verifiedStart(before, after) {
  if (!before || before.value == null) return null
  if (!after || after.value == null || Number(after.value) === Number(before.value)) return { value: Number(before.value), at: before.capturedAt }
  return { value: Number(after.value), at: after.capturedAt }
}

/**
 * The standing: everyone's gain, biggest first, with the rank (ties share a rank, "1, 2, 2, 4"), the gap to the player above
 * and whether they joined late. `members`: [{ playerId, username, displayName, startXp, endXp, currentXp, joinedAt }]. The
 * value counted is the end XP when the competition is over, otherwise the current XP. Entrants whose start has not been taken
 * yet rank last with a gain of nothing and `pending: true`.
 */
export function standings(members, { startsAt }) {
  const rows = (members || []).map((m) => {
    const start = m.startXp == null ? null : Number(m.startXp)
    const now = m.endXp != null ? Number(m.endXp) : m.currentXp != null ? Number(m.currentXp) : null
    const pending = start == null || now == null
    return {
      playerId: m.playerId,
      username: m.username,
      displayName: m.displayName,
      startXp: start,
      currentXp: now,
      gain: pending ? 0 : Math.max(now - start, 0),
      // XP gained in each skill over the same time (see skillGainsBetween); null when it could not be worked out.
      skillGains: m.skillGains || null,
      pending,
      // Joined after the start, and not counted from the start: someone who joined late but whose XP since the start is on record is not "late".
      joinedLate: new Date(m.joinedAt).getTime() > new Date(startsAt).getTime() + LATE_GRACE_MS && !(m.startAt && new Date(m.startAt).getTime() <= new Date(startsAt).getTime() + LATE_GRACE_MS),
      // When they joined, so a late joiner's badge can say when (kept as an ISO time, null when unknown).
      joinedAt: m.joinedAt && !Number.isNaN(new Date(m.joinedAt).getTime()) ? new Date(m.joinedAt).toISOString() : null,
    }
  })
  rows.sort((a, b) => Number(a.pending) - Number(b.pending) || b.gain - a.gain || String(a.username).toLowerCase().localeCompare(String(b.username).toLowerCase()))
  let lastGain = null
  let lastRank = 0
  return rows.map((r, i) => {
    const rank = lastGain !== null && r.gain === lastGain && !r.pending ? lastRank : i + 1
    lastGain = r.gain
    lastRank = rank
    return { ...r, rank, gapToAbove: i === 0 ? null : rows[i - 1].gain - r.gain }
  })
}

/** What is stored when a competition finishes: the final standing, with no live fields. */
export function freezeResults(rows) {
  return rows.map((r) => ({ playerId: r.playerId, username: r.username, displayName: r.displayName, rank: r.rank, gain: r.gain, startXp: r.startXp, endXp: r.currentXp, joinedLate: r.joinedLate, joinedAt: r.joinedAt || null, pending: r.pending, skillGains: r.skillGains || null }))
}

/** The winner or winners (a tie for first), from standings or frozen results. A competition nobody gained in has none. */
export const winnersOf = (rows) => rows.filter((r) => r.rank === 1 && r.gain > 0 && !r.pending)

/** An activity in words: "Zulrah", "Master clues", "All clues". */
export function activityName(name) {
  const tier = /^Clue Scrolls \((\w+)\)$/.exec(name)?.[1]
  if (tier) return tier === 'all' ? 'All clues' : `${tier[0].toUpperCase()}${tier.slice(1)} clues`
  return name
}

/** What a competition measures, in words: "Mining XP", "Overall XP", "Zulrah kills", "Master clues". */
export function metricLabel(c) {
  if (c.metric === 'overall_xp') return 'Overall XP'
  if (c.metric === 'activity') return isBoss(c.skill) ? `${c.skill} kills` : activityName(c.skill)
  return `${c.skill} XP`
}

const OTHER_UNITS = { 'Collections Logged': 'log', 'Rifts closed': 'rift', 'Soul Wars Zeal': 'zeal', 'Colosseum Glory': 'glory' }
/** The word that goes after a gain: "XP", "kills", "clues" ("kill" and "clue" for one). Empty for a score with no natural unit. */
export function gainUnit(c, n = 2) {
  if (c.metric !== 'activity') return 'XP'
  const many = Number(n) !== 1
  if (isBoss(c.skill)) return many ? 'kills' : 'kill'
  if (isClue(c.skill)) return many ? 'clues' : 'clue'
  const unit = OTHER_UNITS[c.skill]
  if (unit) return many && unit !== 'zeal' && unit !== 'glory' ? `${unit}s` : unit
  return 'points'
}

/** "+1.2M XP", "+12 kills": a gain with its unit. */
export const gainText = (c, n) => `+${formatXp(n)} ${gainUnit(c, n)}`

/** What to say when nobody scored: "Nobody gained any XP", "Nobody got a Zulrah kill". */
export function nobodyText(c) {
  if (c.metric !== 'activity') return 'Nobody gained any XP'
  if (isBoss(c.skill)) return `Nobody got a ${c.skill} kill`
  if (isClue(c.skill)) return 'Nobody finished a clue'
  return 'Nobody made any progress'
}

/** "2 days 11 hours", "5 hours 20 minutes", "12 minutes": a time left, as words (at least a minute). */
export function timeLeftText(ms) {
  const mins = Math.max(Math.floor(ms / 60_000), 1)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const minutes = mins % 60
  const unit = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
  if (days) return hours ? `${unit(days, 'day')} ${unit(hours, 'hour')}` : unit(days, 'day')
  if (hours) return minutes ? `${unit(hours, 'hour')} ${unit(minutes, 'minute')}` : unit(hours, 'hour')
  return unit(minutes, 'minute')
}

const dayOf = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' })
const names = (rows) => rows.map((r) => r.displayName).join(' and ')

/**
 * What a competition says about itself when it is shared, from the competition ({ title, status, metric, skill, startsAt, endsAt, entrants })
 * and its standing: the status word, the line about time, a headline naming who leads (or won) and a sentence for the link preview.
 */
export function describeCompetition(c, rows, now = Date.now()) {
  const lead = winnersOf(rows || [])
  const people = `${c.entrants} ${c.entrants === 1 ? 'player' : 'players'}`
  const what = metricLabel(c)
  const gain = lead[0] ? gainText(c, lead[0].gain) : ''
  const over = now >= new Date(c.endsAt).getTime()
  let statusLabel
  let timeLabel
  let headline
  let description
  if (c.status === 'finished') {
    statusLabel = 'Finished'
    timeLabel = `Ended ${dayOf(c.endsAt)}`
    headline = lead.length ? `${names(lead)} won with ${gain}` : nobodyText(c)
    description = lead.length ? `${names(lead)} won ${c.title} with ${gain} (${what}). ${people} took part.` : `${c.title} finished with no winner: ${nobodyText(c).toLowerCase()}.`
  } else if (c.status === 'cancelled') {
    statusLabel = 'Cancelled'
    timeLabel = 'Cancelled'
    headline = 'This competition was cancelled'
    description = `${c.title} was cancelled.`
  } else if (c.status === 'scheduled' || now < new Date(c.startsAt).getTime()) {
    statusLabel = 'Starting soon'
    timeLabel = `Starts ${dayOf(c.startsAt)}`
    headline = `${people} signed up so far`
    description = `${c.title} (${what}) starts ${dayOf(c.startsAt)}. ${people} signed up. Join in with your RuneScape name.`
  } else {
    statusLabel = over ? 'Finishing up' : 'Running'
    timeLabel = over ? 'Finishing up' : `${timeLeftText(new Date(c.endsAt).getTime() - now)} left`
    headline = lead.length ? `${names(lead)} ${lead.length > 1 ? 'lead' : 'leads'} with ${gain}` : 'Nobody has gained yet'
    description = `${lead.length ? `${names(lead)} ${lead.length > 1 ? 'lead' : 'leads'} ${c.title} with ${gain}.` : `${c.title} (${what}) is on.`} ${people}${over ? '' : `, ${timeLeftText(new Date(c.endsAt).getTime() - now)} left`}. Join in with your RuneScape name.`
  }
  return { statusLabel, timeLabel, headline, description }
}

/**
 * One competition as the Explore list on the Clans page shows it, from a row joined with its clan: what it measures, the window, how many
 * are in, which clan runs it and who is on top. `leader` is the current leader of a running one; a finished one names its winner from
 * the frozen results (`tied` is how many shared first place when more than one did).
 */
export function exploreEntry(row, leader = null) {
  const finished = row.status === 'finished'
  const results = finished && Array.isArray(row.results) ? row.results : []
  const winners = winnersOf(results).map((r) => ({ username: r.username, displayName: r.displayName, gain: r.gain }))
  return {
    id: row.id,
    title: row.title,
    metric: row.metric,
    skill: row.metric === 'overall_xp' ? '' : row.skill,
    label: metricLabel(row),
    unit: gainUnit(row, 2),
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    entrants: finished ? results.length : Number(row.entrants) || 0,
    clan: { slug: row.clan_slug, name: row.clan_name },
    official: Boolean(row.official),
    top: finished ? winners[0] || null : leader,
    tied: finished && winners.length > 1 ? winners.length : 0,
  }
}
