// The plan on the map: which steps of a training plan can be shown on a skill guide's map, and where.
//
// Nothing here decides what to train: the plan did that. A step can be placed when its skill has a guide and its method is one the guide knows (an Agility
// course names its catalog method; Farming runs are the guide's run). Every other step has no pin and stays in the list as it is.
import { GUIDES } from '@/data/guides'
import { planFor, spotView } from '@/utils/guides'

const RANK = { open: 0, unconfirmed: 1, locked: 2 }
const FARMING_RUN_IDS = new Set(['farming-runs', 'farming-trees', 'farming-herb-runs'])

// A pin's id is the guide and the spot, since two guides can each have a "falador".
export const pinId = (guide, spot) => `${guide.slug}:${spot.id}`
const pinned = (guide, spot) => ({ ...spot, id: pinId(guide, spot) })

/** The guide that can place a step of this skill, or null. */
export const guideFor = (skill) => GUIDES.find((g) => g.skill === skill) || null

/** The spots a step's method is trained at (primary first), or [] when the guide has none for it. */
function spotsFor(guide, step, ctx) {
  const method = step.seg?.method
  if (!method) return []
  if (guide.spots.some((s) => s.methodIds)) return guide.spots.filter((s) => s.methodIds?.includes(method.id))
  if (!FARMING_RUN_IDS.has(method.id)) return []
  const level = step.seg.startLevel || 1
  return planFor(guide, { ctx: { ...ctx, levels: { ...(ctx.levels || {}), [guide.skill]: level } }, level, routeId: 'standard' }).steps.map((s) => s.spot)
}

/**
 * Each step that is still to do, in the plan's order, with where it goes on the map.
 * Each: { step, guide, spots: [pinned spot], views: [spot view], view, raw, mapped }: `views` has one per spot as the guide shows it (its state at the level the
 * step starts, ids made unique with pinId), `view` is the first of them (the place the step goes) and `raw` that place as the guide has it.
 * Steps with no place have `mapped: false` and no spots.
 */
export function mapSteps(steps, ctx = {}) {
  return (steps || [])
    .filter((s) => !s.done)
    .map((step) => {
      const guide = guideFor(step.skill)
      const at = { ...ctx, levels: { ...(ctx.levels || {}), [step.skill]: step.seg?.startLevel || 1 } }
      const spots = guide ? spotsFor(guide, step, ctx) : []
      if (!guide || !spots.length) return { step, guide: null, spots: [], views: [], view: null, raw: null, mapped: false }
      // The place the step goes is the first one the player can use at that level (a guild they cannot enter yet is passed over), else the first listed.
      const views = spots.map((s) => ({ ...spotView(s, at), spot: pinned(guide, s), raw: s })).sort((a, b) => RANK[a.state] - RANK[b.state])
      return { step, guide, spots: views.map((v) => v.spot), views, view: views[0], raw: views[0].raw, mapped: true }
    })
}

/** Whether any step can be shown on the map (the switch is only offered then). */
export const canMap = (steps, ctx = {}) => mapSteps(steps, ctx).some((m) => m.mapped)
