// The rules for renaming a claimed profile. Pure, so they can be tested without a database or the hiscores.

export const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
/** A profile can be renamed once in this many days (a name change in game costs real money and is not done often). */
export const RENAME_COOLDOWN_DAYS = 14

/** The new name, trimmed, or null when it is not a name the game allows. */
export function cleanNewName(raw) {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim()
  return NAME_RE.test(name) && !/^[ _-]|[ _-]$/.test(name) ? name : null
}

/**
 * Does this look like the same character under a new name? Experience only ever goes up, so every skill the profile had must have at least as
 * much XP now. Anything less means a different person's stats. `before` and `after` are { Skill: { xp } }.
 */
export function continuesFrom(before = {}, after = {}) {
  return lowerSkills(before, after).length === 0
}

/** The skills that have less XP in `after` than in `before`, as [{ skill, before, after }]: the reason stats cannot be the same character's. */
export function lowerSkills(before = {}, after = {}) {
  return Object.keys(before)
    .filter((n) => Number(after[n]?.xp ?? 0) < Number(before[n]?.xp ?? 0))
    .map((n) => ({ skill: n, before: Number(before[n]?.xp ?? 0), after: Number(after[n]?.xp ?? 0) }))
}

/** Days left before another rename is allowed (0 when it is allowed now). `changedAt` is when the last one happened. */
export function renameWaitDays(changedAt, now = Date.now()) {
  if (!changedAt) return 0
  const left = RENAME_COOLDOWN_DAYS * 86_400_000 - (now - new Date(changedAt).getTime())
  return left > 0 ? Math.ceil(left / 86_400_000) : 0
}
