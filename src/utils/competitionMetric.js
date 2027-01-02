import { activityIcon, activityLabel, isBoss, isClue } from '@/utils/hiscoreActivities'
import { SKILL_NAMES, formatXp, skillIconLarge, skillIconSrc } from '@/utils/osrsSkills'

// What a competition measures and how a gain is written, for every kind: XP in a skill, overall XP, or the score in a hiscores activity (the server
// keeps the same words, utils/competitions.js). `c` is anything with { metric, skill }.

export const isActivityRace = (c) => c?.metric === 'activity'

/** "Mining XP", "Overall XP", "Zulrah kills", "Master clues". */
export function metricLabel(c) {
  if (c.metric === 'overall_xp') return 'Overall XP'
  if (c.metric === 'activity') return isBoss(c.skill) ? `${c.skill} kills` : activityLabel(c.skill)
  return `${c.skill} XP`
}

const OTHER_UNITS = { 'Collections Logged': 'log', 'Rifts closed': 'rift', 'Soul Wars Zeal': 'zeal', 'Colosseum Glory': 'glory' }
/** The word after a gain: "XP", "kills", "clues" (singular for one). */
export function gainUnit(c, n = 2) {
  if (c.metric !== 'activity') return 'XP'
  const many = Number(n) !== 1
  if (isBoss(c.skill)) return many ? 'kills' : 'kill'
  if (isClue(c.skill)) return many ? 'clues' : 'clue'
  const unit = OTHER_UNITS[c.skill]
  if (unit) return many && unit !== 'zeal' && unit !== 'glory' ? `${unit}s` : unit
  return 'points'
}

/** "+1.2M XP", "+12 kills". */
export const gainText = (c, n) => `+${formatXp(n)} ${gainUnit(c, n)}`

/** What to say when nobody scored. */
export function nobodyText(c) {
  if (c.metric !== 'activity') return 'Nobody gained any XP'
  if (isBoss(c.skill)) return `Nobody got a ${c.skill} kill`
  if (isClue(c.skill)) return 'Nobody finished a clue'
  return 'Nobody made any progress'
}

/** The picture for a skill or activity by name (a skill's icon, or the hiscores picture of an activity). */
export function iconForName(name, size = 28) {
  return name === 'Overall' || SKILL_NAMES.includes(name) ? skillIconSrc(name) : activityIcon(name, size) || skillIconSrc('Overall')
}

/** The picture for a competition: the skill's icon, the Overall icon, or the activity's. */
export function metricIcon(c, size = 28) {
  if (c.metric === 'overall_xp') return skillIconSrc('Overall')
  if (c.metric === 'activity') return activityIcon(c.skill, size) || skillIconSrc('Overall')
  return size >= 40 ? skillIconLarge(c.skill) : skillIconSrc(c.skill)
}
