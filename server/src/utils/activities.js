// The hiscores' activity scores: every boss's kill count, every clue scroll tier and the minigames and other counters Jagex publishes
// (Zulrah, Clue Scrolls (all), Soul Wars Zeal, Collections Logged, ...). They come in the same response as the skills.
// Stored per player as { "Zulrah": [score, rank] }: only what the player has a score in. The hiscores say -1 (or 0, for some accounts) for an
// activity a player has none in, and those are left out, so a missing name means none. The rank is null when none is given. Whatever names the
// hiscores use are kept, so a new boss is tracked the day it appears.

const NAME_MAX = 80

/** The hiscores' `activities` list ([{ name, rank, score }]) as { name: [score, rank] }. Entries with no score (-1 or 0), nameless and malformed ones are dropped. */
export function normalizeActivities(list) {
  const out = {}
  for (const a of Array.isArray(list) ? list : []) {
    const name = typeof a?.name === 'string' ? a.name.trim().slice(0, NAME_MAX) : ''
    const score = Number(a?.score)
    if (!name || !Number.isFinite(score) || score < 1) continue
    const rank = Number(a?.rank)
    out[name] = [Math.floor(score), Number.isFinite(rank) && rank > 0 ? Math.floor(rank) : null]
  }
  return out
}

/**
 * How a new reading differs from the last saved one: `scores` is true when any score is different (or there is a new one), `ranks` when only a
 * rank is. An activity missing from the new reading is ignored, so a hiscores response that leaves some out does not look like a change.
 */
export function compareActivities(prev, next) {
  let scores = false
  let ranks = false
  for (const [name, [score, rank]] of Object.entries(next || {})) {
    const was = prev?.[name]
    if (!was || was[0] !== score) scores = true
    else if (was[1] !== rank) ranks = true
  }
  return { scores, ranks }
}

/**
 * The newest scores as rows for a profile, each with what it gained in every window: `baselines` is { period: scores at the window's start }.
 * A gain of null means the activity was not on the hiscores when the window began. The hiscores leave low scores out, so counting its first
 * appearance as a gain from nothing would overstate it.
 */
export function activityRows(latest, baselines) {
  return Object.entries(latest || {}).map(([name, [score, rank]]) => ({
    name,
    score,
    rank,
    gains: Object.fromEntries(Object.entries(baselines).map(([period, base]) => [period, base?.[name] ? Math.max(score - base[name][0], 0) : null])),
  }))
}
