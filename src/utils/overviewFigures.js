// The figures at the top of a profile's overview, as a short list of { label, value, sub, tone, pct } (pct draws a thin bar toward the maximum): what the account is (total level, total XP, combat, 99s, rank)
// and how it is going (the last 30 days, the streak, how long it has been tracked). Pure, so it is easy to test; anything the profile does not know is left out.
import { SKILL_NAMES, formatXp } from '@/utils/osrsSkills'
import { MAX_XP } from '@/utils/planner'
import { combatLevel } from '@/utils/combat'
import { MAX_TOTAL_LEVEL, count99s } from '@/utils/profile'

const SKILLS = SKILL_NAMES.filter((n) => n !== 'Overall')
const COMBAT = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic']

/** How far along the road to 200M in every skill: 0.3 under ten percent, a whole number above. */
export function roadPercent(overallXp) {
  const share = (Number(overallXp) / (SKILLS.length * MAX_XP)) * 100
  return share < 10 ? Number(share.toFixed(1)) : Math.round(share)
}

const fullDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/**
 * latest: the newest snapshot. month: { xp, topSkill, topSkillXp } from the player's gains. streak: { current, longest } or null. firstAt: when the
 * first snapshot was saved (it can be older than TickGains when history was imported). trackedAt: when TickGains itself started tracking the player. now: the time to count days from.
 */
export function overviewFigures({ latest, month = null, streak = null, firstAt = null, trackedAt = null, now = Date.now() }) {
  if (!latest) return []
  const out = []
  out.push({ key: 'total', label: 'Total level', value: Number(latest.overallLevel).toLocaleString('en-US'), sub: `of ${MAX_TOTAL_LEVEL.toLocaleString('en-US')}`, pct: Math.min((Number(latest.overallLevel) / MAX_TOTAL_LEVEL) * 100, 100) })
  out.push({ key: 'xp', label: 'Total XP', value: formatXp(latest.overallXp), sub: `${roadPercent(latest.overallXp)}% of max`, pct: Math.min((Number(latest.overallXp) / (SKILLS.length * MAX_XP)) * 100, 100) })
  const levels = {}
  for (const n of COMBAT) {
    const lv = Number(latest.skills?.[n]?.level)
    if (Number.isFinite(lv) && lv > 0) levels[n] = lv
  }
  if (Object.keys(levels).length) out.push({ key: 'combat', label: 'Combat level', value: String(combatLevel(levels)), sub: 'of 126', pct: (combatLevel(levels) / 126) * 100 })
  out.push({ key: 'n99', label: 'Skills at 99', value: `${count99s(latest)}`, sub: `of ${SKILLS.length}`, pct: (count99s(latest) / SKILLS.length) * 100 })
  if (latest.overallRank > 0) out.push({ key: 'rank', label: 'Overall rank', value: `#${Number(latest.overallRank).toLocaleString('en-US')}`, sub: 'on the hiscores' })
  if (month && month.xp > 0) {
    const share = month.topSkill && month.topSkillXp > 0 ? Math.round((month.topSkillXp / month.xp) * 100) : 0
    out.push({ key: 'month', label: 'Last 30 days', value: `+${formatXp(month.xp)}`, tone: 'gain', sub: share ? `${share}% in ${month.topSkill}` : 'XP gained' })
  }
  if (streak && streak.current >= 1) out.push({ key: 'streak', label: 'Streak', value: `${streak.current} ${streak.current === 1 ? 'day' : 'days'}`, sub: streak.current >= streak.longest ? 'their longest yet' : `best is ${streak.longest}` })
  if (firstAt) {
    const days = Math.max(Math.round((now - new Date(firstAt).getTime()) / 86_400_000), 0)
    out.push({ key: 'tracked', label: 'Tracked since', value: fullDate(firstAt), sub: `${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'} of history`, note: trackedAt ? `On TickGains since ${fullDate(trackedAt)}` : '' })
  }
  return out
}
