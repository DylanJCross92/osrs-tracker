// What a quest that pays XP into a goal is worth: the time it takes in all (the levels it asks for that still have to be trained, plus
// the quests before it, plus the quest itself) against the training time its XP saves. Pure: the planner's own estimate is passed in.

/**
 * quest: { xp } the XP it pays into `goal.skill`; goal: { skill, level } what is being trained for; missing: [{ skill, level }] levels the
 * quest (and what it needs first) asks for that are not had yet; minutes: the time of the quests themselves; goals: { Skill: level } every
 * level being aimed at (training one of those is on the way, not extra); estimate(skill, { level }) -> { hours, xp, target, level } or null.
 * Returns { trainHours, questHours, totalHours, savedHours, netHours, blocked }.
 */
export function questWorth({ xp = 0, goal, missing = [], minutes = 0, goals = {}, estimate }) {
  let trainHours = 0
  let blocked = false
  for (const need of missing) {
    // Training a skill the goal already needs that high costs nothing extra.
    if ((goals[need.skill] ?? 0) >= need.level) continue
    const e = estimate(need.skill, { level: need.level })
    if (!e) {
      blocked = true
      continue
    }
    // Where the account cannot get to the level asked for (a build's limit), the quest cannot be done.
    if (e.target == null) {
      if (e.level < need.level) blocked = true
      continue
    }
    if (e.target < need.level) blocked = true
    trainHours += e.hours || 0
  }
  const own = goal ? estimate(goal.skill, { level: goal.level }) : null
  const rate = own?.xp > 0 && own.hours > 0 ? own.hours / own.xp : 0
  const savedHours = rate ? Math.min(xp, own.xp) * rate : 0
  const questHours = minutes / 60
  const totalHours = trainHours + questHours
  return { trainHours, questHours, totalHours, savedHours, netHours: savedHours - totalHours, blocked }
}

/** Best first: quests that can be done, those that save the most time net of what they take; ones that only open a method (no XP) after them. */
export function rankByWorth(rows) {
  return [...rows].sort((a, b) => Number(a.worth.blocked) - Number(b.worth.blocked) || Number(a.opens) - Number(b.opens) || b.worth.netHours - a.worth.netHours || a.worth.totalHours - b.worth.totalHours)
}
