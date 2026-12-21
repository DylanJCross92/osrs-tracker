import { formatGp, formatHours } from '@/utils/planner'
import { GOALS, goalText } from '@/utils/smartProfile'

// What a Smart Planner plan is for, said at the top of the plan: the answer it was made from, in a sentence, and for each skill what it trains and (for a plan
// to make money) what that earns. Every figure is the plan's own (its timeline and each goal's route), so it moves when the plan is changed. Pure.

const LEADS = {
  skills: 'Skills are brought up tier by tier, so nothing is left far behind.',
  combat: 'These are the levels behind each tier of gear and prayers.',
  quests: 'Quest shortcuts first, then the levels they lead to.',
  afk: 'Methods you can leave running with little attention.',
  hardcore: 'The fastest hands-on methods, in the skills that reward effort most.',
}

const short = (gp) => formatGp(Math.round(Math.abs(gp))).replace(/^[+-]/, '').replace(/ gp$/, '')

/** The methods a goal's route uses, in order: "Blast mining", "Blast mining and Granite", "A, B and 2 more". */
export function methodNames(plan) {
  const names = []
  for (const seg of plan?.segments || []) {
    const name = seg.method?.name
    if (name && !names.includes(name)) names.push(name)
  }
  if (names.length <= 2) return names.join(' and ')
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`
}

/**
 * @param {{ profile: object, plans: object[], timeline: { entries: object[] }, hoursPerDay: number }} input
 * @returns {null | { kicker: string, headline: string, sub: string, money: boolean, rows: object[] }}
 */
export function planPurpose({ profile, plans, timeline }) {
  if (!profile || !timeline?.entries?.length) return null
  const entries = timeline.entries.filter((e) => !e.done)
  if (!entries.length) return null
  const money = profile.goal === 'money'
  const goal = GOALS.find((g) => g.key === profile.goal)
  const hours = entries.reduce((sum, e) => sum + (e.hours || 0), 0)
  const rows = entries.map((e) => {
    const plan = plans[timeline.entries.indexOf(e)]
    const gp = e.netGp
    return {
      skill: e.skill,
      levels: `${e.startLevel} → ${e.targetLevel}`,
      hours: e.hours,
      method: methodNames(plan),
      // what training it earns (or costs), and an hour of it
      gp: money && gp != null && e.hours > 0 ? gp : null,
      gpText: money && gp != null && e.hours > 0 ? `${gp < 0 ? '-' : '+'}${short(gp)} gp` : '',
      rateText: money && gp != null && e.hours > 0 ? `${short(gp / e.hours)} gp an hour` : '',
      cost: money && gp != null && gp < 0,
      timeText: formatHours(e.hours),
    }
  })
  if (money) {
    const known = entries.filter((e) => e.netGp != null)
    const total = known.reduce((sum, e) => sum + e.netGp, 0)
    const earning = total > 0 && hours > 0
    const aim = Number(profile.moneyGoal) || 0
    // Aiming for an amount: how far the plan gets, in a line and a bar. The plan is built to reach it; it can fall short when there is not enough to train.
    const reaches = aim > 0 && earning ? Math.min(1, total / aim) : null
    return {
      kicker: aim ? `Your aim: ${goalText(aim)} gp` : 'How this makes money',
      headline: !earning ? 'Trained for the money it opens up' : aim ? (total >= aim ? `Earns about ${short(total)} gp: your ${goalText(aim)} gp aim is reached` : `Earns about ${short(total)} gp, ${Math.floor(reaches * 100)}% of your ${goalText(aim)} gp aim`) : `About ${short(total)} gp earned while you train`,
      aim,
      reaches,
      sub: earning
        ? `${aim && total < aim ? 'The best-paying methods you can do now do not add up to the aim, so this is as far as the plan goes at your levels; as you level it can be made again for more. ' : ''}Each skill is trained with the method that pays best at your level, then moves to a better one as you level up. You earn from what you gather and sell, about ${short(total / hours)} gp an hour across the plan.`
        : 'These levels unlock the methods that pay best, so the money comes after them rather than during them.',
      money: true,
      rows,
    }
  }
  return { kicker: 'What this plan does', headline: goal?.hint || 'A plan made from your answers', sub: LEADS[profile.goal] || '', money: false, rows }
}
