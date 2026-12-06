// The big milestones that can be shared on a card of their own: a level 99, 200M XP in a skill, a total level of 2,000 or more and 1B or 2B total
// XP. What each is called, the short name it has in a link, and the words that go with a share. The short names mirror
// server/src/utils/milestoneShare.js.
import { SKILL_NAMES } from '@/utils/osrsSkills'

export const XP_200M = 200_000_000
export const MAX_TOTAL = SKILL_NAMES.length * 99
const TOTAL_LEVELS = [2000, 2200, MAX_TOTAL]
const TOTAL_XPS = [1_000_000_000, 2_000_000_000]
// "Just reached" is only said while it is news.
const FRESH_MS = 7 * 86_400_000

const skillNamed = (raw) => SKILL_NAMES.find((n) => n.toLowerCase() === String(raw || '').toLowerCase()) || null

/** '99-mining', '200m-mining', 'total-level-2000', 'total-xp-1b', or '' for a milestone that has no card. */
export function milestoneSlug({ type, skill = '', value } = {}) {
  const v = Number(value)
  const known = skillNamed(skill)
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

export const is99 = (m) => m?.type === 'skill_level' && Number(m.value) === 99 && !!m.skill
const n = (v) => Number(v).toLocaleString('en-US')
const billions = (v) => `${Number(v) / 1_000_000_000}B`

/** A short name for a button: "99 Mining", "200M Mining", "Maxed", "2,000 total", "1B XP". */
export function milestoneLabel(m) {
  if (m.type === 'skill_level') return `99 ${m.skill}`
  if (m.type === 'skill_xp') return `200M ${m.skill}`
  if (m.type === 'total_xp') return `${billions(m.value)} XP`
  return Number(m.value) === MAX_TOTAL ? 'Maxed' : `${n(m.value)} total`
}

/** What follows "reached": "99 Mining", "200M Mining XP", "2,000 total level", "the max total level, 2,376", "1B total XP". */
export function milestoneReached(m) {
  if (m.type === 'skill_level') return `99 ${m.skill}`
  if (m.type === 'skill_xp') return `200M ${m.skill} XP`
  if (m.type === 'total_xp') return `${billions(m.value)} total XP`
  return Number(m.value) === MAX_TOTAL ? `the max total level, ${n(m.value)}` : `${n(m.value)} total level`
}

export const freshlyReached = (occurredAt, now = Date.now()) => !!occurredAt && now - new Date(occurredAt).getTime() < FRESH_MS

/**
 * The share window's heading and the words that go out with a share. `mine` speaks in the first person; anybody else is sharing about the player,
 * by name. `count` is how many are on offer in the window.
 */
export function milestoneShareWords(m, { name, mine = false, fresh = false, count = 1 } = {}) {
  const noun = m.type === 'skill_level' ? (count > 1 ? '99s' : '99') : m.type === 'skill_xp' ? '200M' : 'milestone'
  const heading = mine ? `Share your ${noun}` : `Share ${name}’s ${noun}`
  const who = mine ? 'I' : name
  const just = fresh ? 'just ' : ''
  if (m.type === 'total_level' && Number(m.value) === MAX_TOTAL) return { heading, text: `${who} ${just}maxed ${mine ? 'my' : 'their'} account in OSRS! ${n(m.value)} total level.` }
  const what = m.type === 'skill_level' ? `level 99 ${m.skill}` : milestoneReached(m)
  return { heading, text: `${who} ${just}reached ${what} in OSRS!` }
}
