import { describe, expect, it } from 'vitest'
import { mapSteps, canMap, pinId } from '@/utils/planMap'
import { getMethod } from '@/data/trainingMethods'

const step = (skill, methodId, startLevel, endLevel, extra = {}) => ({
  id: `${skill}:${startLevel}`,
  skill,
  seg: { startLevel, endLevel, hours: 5, method: methodId ? getMethod(methodId) : null, ...extra },
})

describe('mapSteps', () => {
  it('places an Agility course on its spot, with a pin id that includes the guide', () => {
    const [m] = mapSteps([step('Agility', 'agility-ardougne', 60, 70)], { levels: { Agility: 60 } })
    expect(m.mapped).toBe(true)
    expect(m.view.spot.id).toBe('agility:ardougne')
    expect(m.view.spot.id).toBe(pinId(m.guide, m.raw))
  })

  it('places a farming run on every stop of the run', () => {
    const [m] = mapSteps([step('Farming', 'farming-runs', 30, 50, { calendar: true })], { levels: {} })
    expect(m.mapped).toBe(true)
    expect(m.views.length).toBeGreaterThan(1)
    expect(m.guide.slug).toBe('farming')
  })

  it('leaves a step with no guide or no place unmapped, and skips finished steps', () => {
    const steps = [step('Herblore', 'herblore-prayer-pots', 30, 50), step('Agility', null, 1, 10), { ...step('Agility', 'agility-ardougne', 60, 70), done: true }]
    const out = mapSteps(steps, {})
    expect(out).toHaveLength(2)
    expect(out.every((m) => !m.mapped)).toBe(true)
    expect(canMap(steps, {})).toBe(false)
  })

  it('checks the spot at the level the step starts, not the level the player has now', () => {
    const [soon] = mapSteps([step('Agility', 'agility-ardougne', 1, 10)], { levels: { Agility: 99 } })
    expect(soon.view.state).toBe('locked')
    const [later] = mapSteps([step('Agility', 'agility-ardougne', 90, 99)], { levels: { Agility: 1 } })
    expect(later.view.state).not.toBe('locked')
  })
})

describe('mapSteps for the other guides', () => {
  it('places a mining, woodcutting or fishing step on a spot that trains its method', () => {
    for (const [skill, id] of [['Mining', 'mining-iron'], ['Woodcutting', 'woodcutting-yew'], ['Fishing', 'fishing-sharks']]) {
      const [m] = mapSteps([step(skill, id, 60, 70)], { levels: {} })
      expect(m.mapped, id).toBe(true)
      expect(m.raw.methodIds).toContain(id)
    }
  })

  it("reads a guild's entry requirement together with the way trained there", () => {
    // Yews grow in several places; the first one listed is the guild, which needs 60 Woodcutting to go in.
    const [yew] = mapSteps([step('Woodcutting', 'woodcutting-yew', 60, 70)], { levels: {} })
    expect(yew.raw.id).toBe('woodcutting-guild')
    // At 45 the guild is shut, so the step goes to the first maples the player can use instead.
    const [maple] = mapSteps([step('Woodcutting', 'woodcutting-maple', 45, 50)], { levels: {} })
    expect(maple.raw.id).toBe('seers')
    expect(maple.view.state).toBe('open')
  })
})
