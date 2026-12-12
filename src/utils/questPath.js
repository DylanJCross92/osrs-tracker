// A route to one quest: the quests to finish first in the order they can be done, and for each the levels to train before it.
// Pure, so the ordering and the counts are tested without a page.
import { QUEST_CAPE, getQuest, questChain } from '@/data/quests'
import { questSlug } from '@/utils/questSlug'
import { SKILL_NAMES } from '@/utils/osrsSkills'

/**
 * `target`: a quest slug. `done`: Set of quest slugs the player has finished. `levels`: { Skill: level } or null when no player is loaded.
 * `ticked`: Set of "Skill:level" the player ticked off by hand.
 * Each step is { slug, name, done, qpReq, needs: [{ skill, level, have, met }], ready }. A level is listed on the first quest that
 * asks for it and again only when a later quest asks for more, so the list reads as "train this, then do that".
 */
export function buildQuestPath(target, { done = new Set(), levels = null, ticked = new Set() } = {}) {
  const goal = getQuest(target)
  if (!goal) return null
  const high = {}
  let blocked = false
  // The quest cape is every quest, so it has no step of its own: the route is the quests.
  const steps = questChain(goal.id).filter((id) => id !== QUEST_CAPE).map((id) => {
    const q = getQuest(id)
    const slug = questSlug(q.name)
    const isDone = done.has(slug)
    const needs = Object.entries(q.reqs || {})
      .filter(([skill, level]) => SKILL_NAMES.includes(skill) && level > (high[skill] || 0))
      .sort((a, b) => b[1] - a[1])
      .map(([skill, level]) => {
        high[skill] = level
        const have = levels?.[skill] ?? null
        return { skill, level, have, met: isDone || (have != null && have >= level) || ticked.has(`${skill}:${level}`) }
      })
    const ready = !isDone && !blocked && needs.every((n) => n.met)
    if (!isDone) blocked = true
    return { slug, name: q.name, done: isDone, qpReq: q.qpReq || 0, needs, ready, time: questTime(q.minutes) }
  })
  const left = steps.filter((s) => !s.done)
  const sum = (list, key) => list.reduce((n, s) => n + s.time[key], 0)
  const allNeeds = steps.flatMap((s) => s.needs)
  const next = steps.find((s) => !s.done) || null
  return {
    target: questSlug(goal.name),
    name: goal.name,
    steps,
    next,
    questsDone: steps.filter((s) => s.done).length,
    questsTotal: steps.length,
    levelsMet: allNeeds.filter((n) => n.met).length,
    levelsTotal: allNeeds.length,
    complete: steps.every((s) => s.done),
    // The time still to go and the time for the whole route, each from the fastest to the average.
    timeLeft: { fast: sum(left, 'fast'), avg: sum(left, 'avg') },
    timeTotal: { fast: sum(steps, 'fast'), avg: sum(steps, 'avg') },
  }
}

const round5 = (m) => Math.max(5, Math.round(m / 5) * 5)
/**
 * A quest's time as { fast, avg } in minutes. `avg` is the catalog's first-run figure (the Wiki's length class for a player who knows the quest,
 * about doubled for someone doing it for the first time: see LENGTH_MINUTES in data/quests.js). `fast` is the Wiki's own class, half of that,
 * for someone who has done it before. There is no speedrun data behind it, so it is the realistic quick end, not a record.
 */
export function questTime(minutes) {
  const avg = Number.isFinite(minutes) && minutes > 0 ? minutes : 0
  return { fast: avg ? round5(avg / 2) : 0, avg }
}

const hm = (m) => {
  const h = Math.floor(m / 60)
  const r = m % 60
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${m} min`
}
/** "20–40 min", "45 min – 1 h 30 min", "2–4 h": the fastest to the average, short where both are in the same unit. */
export function formatTimeRange({ fast, avg }, { round = false } = {}) {
  // A total over many quests reads better to the nearest quarter of an hour.
  if (round) {
    const q = (m) => (m >= 60 ? Math.round(m / 15) * 15 : m)
    fast = q(fast)
    avg = q(avg)
  }
  if (!avg) return ''
  if (fast >= avg) return hm(avg)
  if (avg < 60) return `${fast}–${avg} min`
  if (fast % 60 === 0 && avg % 60 === 0) return `${fast / 60}–${avg / 60} h`
  return `${hm(fast)} – ${hm(avg)}`
}

/**
 * The next step of a route as a suggestion card (the same shape as the tracker's other suggestions), so "what to do next" leads with it.
 * null when there is no route or it is finished.
 */
export function pathSuggestion(path) {
  const step = path?.next
  if (!step) return null
  const todo = step.needs.filter((n) => !n.met)
  const at = path.steps.indexOf(step) + 1
  const last = step === path.steps[path.steps.length - 1] && path.target !== QUEST_CAPE
  return {
    kind: 'quest',
    key: `path:${step.slug}`,
    id: `quest:${step.slug}`,
    name: step.name,
    onPath: true,
    status: todo.length ? 'almost' : 'ready',
    why: last ? `The quest your route leads to: ${path.name}.` : `Step ${at} of ${path.questsTotal} on your route to ${path.name}.`,
    bold: last ? [path.name] : [`Step ${at} of ${path.questsTotal}`, path.name],
    noteBold: todo.map((n) => `${n.level} ${n.skill}`),
    note: todo.length ? `Train first: ${todo.map((n) => `${n.level} ${n.skill}`).join(', ')}` : 'You meet every level it needs',
  }
}

/**
 * The levels a route still asks for: one entry per skill (the highest level it needs that is not met yet) as { skill, level, have }, the biggest
 * gap first. `have` is the loaded player's level, or null without one.
 */
export function outstandingLevels(path) {
  const out = new Map()
  for (const s of path?.steps || []) {
    if (s.done) continue
    for (const n of s.needs) {
      if (n.met) continue
      const old = out.get(n.skill)
      if (!old || n.level > old.level) out.set(n.skill, { skill: n.skill, level: n.level, have: n.have })
    }
  }
  return [...out.values()].sort((a, b) => b.level - (b.have ?? 1) - (a.level - (a.have ?? 1)) || b.level - a.level)
}
