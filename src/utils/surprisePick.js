// "Surprise me" on the training path: pick one skill to work on from the ones with something left, and say what its next step is. Nothing here changes the
// plan or its order. Pure (the random number is passed in), so it can be tested.

/**
 * What each skill with something left would have the player do now: [{ skill, fromLevel, toLevel, method, hours }].
 * `plans` are the planner's results, in the order of `goals`; `isDone(i)` says a goal has nothing left; `blocked(method)` says the player is missing something
 * a method needs (such skills are left out, so a pick is always something they can start today).
 */
export function surpriseCandidates(goals, plans, { isDone = () => false, blocked = () => false } = {}) {
  const out = []
  goals.forEach((g, i) => {
    const plan = plans[i]
    if (!plan || isDone(i)) return
    // The step the player is on: the first that ends above the XP they have now.
    const step = (plan.segments || []).find((s) => s.method && s.toXp > (plan.startXp ?? g.currentXp ?? 0))
    if (!step || blocked(step.method)) return
    out.push({ skill: g.skill, fromLevel: step.startLevel, toLevel: step.endLevel, method: step.method, hours: step.hours ?? null })
  })
  return out
}

/** One of the candidates, chosen at random and never the one picked last time when there is another to pick. `rand` gives a number from 0 up to (not including) 1. */
export function pickSurprise(candidates, lastSkill = '', rand = Math.random) {
  if (!candidates.length) return null
  const pool = candidates.length > 1 ? candidates.filter((c) => c.skill !== lastSkill) : candidates
  return pool[Math.min(Math.floor(rand() * pool.length), pool.length - 1)]
}
