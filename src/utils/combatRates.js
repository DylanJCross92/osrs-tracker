import { averageRate } from '@/utils/methodRates'

// Melee xp an hour rises with level on its own, even with the same gear: Strength sets the biggest hit (and so the damage an hour, at 4 xp a point), and a
// player at level 30 hits for far less than one at level 70 in the same set. The catalog's melee methods used to carry one flat figure for the whole level
// range; this gives each a step table that follows the max hit, so the planner works hours out level by level (see utils/methodRates.js).
//
// The shape comes from the OSRS Wiki's maximum melee hit formula (Maximum_melee_hit):
//   effective strength = level + 8 + 3 (the aggressive style), then max hit = floor(0.5 + effective strength × (equipment strength bonus + 64) / 640)
// with the equipment held at one typical set, so only the level changes. The attack and strength levels are taken to be the level of the skill being
// trained, since the three are trained together (see utils/meleeOrder.js). Accuracy is left out: the crabs these methods mostly use have almost no
// defence, so nearly every swing lands. The size of each figure is still the catalog's own: the steps are scaled so the average over the method's levels
// is the figure the method already had, so the rates shown for a whole method do not move, only how they climb.

/** The equipment strength bonus held fixed (a mid-game set); it barely changes the shape, only the rounding of the max hit. */
export const GEAR_STRENGTH = 80
const STEP = 5

/** Max hit at a melee level (Strength) for an equipment strength bonus. */
export const maxHitAt = (level, strengthBonus = GEAR_STRENGTH) => Math.floor(0.5 + ((level + 8 + 3) * (strengthBonus + 64)) / 640)

/**
 * The step table [[fromLevel, xpPerHour], ...] for a melee method over [minLevel, maxLevel] (level 99 when it has no cap) whose levels-average is
 * `flat`. Steps start at the method's first level and then at every 5th level. Null when the range is too short to have steps.
 */
export function meleeRates(minLevel, maxLevel, flat) {
  const end = maxLevel ?? 99
  const starts = [minLevel]
  for (let l = Math.floor(minLevel / STEP) * STEP + STEP; l <= end; l += STEP) starts.push(l)
  if (starts.length < 2 || !(flat > 0)) return null
  const raw = starts.map((from, i) => {
    const to = Math.min((starts[i + 1] ?? end + 1) - 1, end)
    return [from, Math.max(maxHitAt((from + to) / 2), 1)]
  })
  // Scaled to the method's average and rounded to 100; rounding the low steps shifts the average a little, so it is scaled once more.
  const scaled = (rows, k) => rows.map(([from, r]) => [from, Math.max(Math.round((r * k) / 100) * 100, 100)])
  const first = scaled(raw, flat / averageRate(raw, minLevel, maxLevel))
  return scaled(first, flat / averageRate(first, minLevel, maxLevel))
}
