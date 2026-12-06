// The big milestones that can be shared on a card of their own, and the short name each has in a link. A level 99 has its own older link
// (/level-99/:skill); its short name is only used to reopen the share window. Mirrors src/utils/milestoneShare.js.
import { SKILL_NAMES } from '../services/osrsHiscores.service.js'

export const XP_200M = 200_000_000
export const MAX_TOTAL = SKILL_NAMES.length * 99
const TOTAL_LEVELS = [2000, 2200, MAX_TOTAL]
const TOTAL_XPS = [1_000_000_000, 2_000_000_000]

const skillNamed = (raw) => SKILL_NAMES.find((n) => n.toLowerCase() === raw) || null

/** '99-mining', '200m-mining', 'total-level-2000', 'total-xp-1b', or '' for a milestone that has no card. */
export function milestoneSlug({ type, skill = '', value } = {}) {
  const v = Number(value)
  const known = skillNamed(String(skill).toLowerCase())
  if (type === 'skill_level' && v === 99 && known) return `99-${known.toLowerCase()}`
  if (type === 'skill_xp' && v === XP_200M && known) return `200m-${known.toLowerCase()}`
  if (type === 'total_level' && TOTAL_LEVELS.includes(v)) return `total-level-${v}`
  if (type === 'total_xp' && TOTAL_XPS.includes(v)) return `total-xp-${v / 1_000_000_000}b`
  return ''
}

/** The milestone a short name stands for ({ type, skill, value }), or null. */
export function parseMilestoneSlug(slug) {
  const s = String(slug || '').trim().toLowerCase()
  let m = /^(99|200m)-([a-z]+)$/.exec(s)
  if (m) {
    const skill = skillNamed(m[2])
    return skill ? (m[1] === '99' ? { type: 'skill_level', skill, value: 99 } : { type: 'skill_xp', skill, value: XP_200M }) : null
  }
  m = /^total-level-(\d{4})$/.exec(s)
  if (m) return TOTAL_LEVELS.includes(Number(m[1])) ? { type: 'total_level', skill: '', value: Number(m[1]) } : null
  m = /^total-xp-([12])b$/.exec(s)
  return m ? { type: 'total_xp', skill: '', value: Number(m[1]) * 1_000_000_000 } : null
}

const n = (v) => Number(v).toLocaleString('en-US')

/** What the card and the link preview say about a milestone: { kicker, lead, headline, pill, sentence }. `sentence` follows the player's name. */
export function milestoneText({ type, skill, value }) {
  if (type === 'skill_level') return { kicker: 'Level 99', lead: 'reached level 99', headline: skill, pill: '99', sentence: `reached level 99 ${skill}` }
  if (type === 'skill_xp') return { kicker: '200M XP', lead: 'reached 200M XP in', headline: skill, pill: '200M', sentence: `reached 200M XP in ${skill}` }
  if (type === 'total_xp') {
    const b = `${value / 1_000_000_000}B`
    return { kicker: 'Total XP', lead: 'reached', headline: `${b} total XP`, pill: b, sentence: `reached ${b} total XP` }
  }
  if (value === MAX_TOTAL) return { kicker: 'Maxed', lead: 'has every skill at 99', headline: 'Maxed', pill: n(value), sentence: `maxed their account, ${n(value)} total level` }
  return { kicker: 'Total level', lead: 'reached total level', headline: n(value), pill: n(value), sentence: `reached ${n(value)} total level` }
}
