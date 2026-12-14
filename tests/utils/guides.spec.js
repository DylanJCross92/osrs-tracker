import { requirementsFor } from '@/data/methodRequirements'
import { describe, it, expect } from 'vitest'
import { guideBySlug } from '@/data/guides'
import { parseRequirementText } from '@/data/methodRequirements'
import { LOCKED, OPEN, UNCONFIRMED, bestNow, patchesAt, planFor, routeFor, runSummary, spotView } from '@/utils/guides'

const farming = guideBySlug('farming')
const agility = guideBySlug('agility')
const ARM = parseRequirementText("My Arm's Big Adventure")[0].id
const spot = (g, id) => g.spots.find((s) => s.id === id)

describe('guide spots', () => {
  it('a spot with nothing needed is open', () => {
    expect(spotView(spot(farming, 'falador'), { levels: { Farming: 30 } }).state).toBe(OPEN)
  })

  it('a level gap locks a spot and a quest nobody has answered leaves it unconfirmed', () => {
    const guild = spot(farming, 'farming-guild')
    expect(spotView(guild, { levels: { Farming: 40 } }).state).toBe(LOCKED)
    expect(spotView(guild, { levels: { Farming: 70 } }).state).toBe(OPEN)
    const troll = spot(farming, 'troll-stronghold')
    expect(spotView(troll, { levels: { Farming: 70 } }).state).toBe(UNCONFIRMED)
    expect(spotView(troll, { levels: { Farming: 70 }, confirmations: { [ARM]: 'missing' } }).state).toBe(LOCKED)
    expect(spotView(troll, { levels: { Farming: 70 }, confirmations: { [ARM]: 'have' } }).state).toBe(OPEN)
  })

  it('an agility course needs its minimum level, which the catalog keeps apart from its requirements', () => {
    const ardougne = spot(agility, 'ardougne')
    expect(spotView(ardougne, { levels: { Agility: 60 } }).state).toBe(LOCKED)
    expect(spotView(ardougne, { levels: { Agility: 90 } }).state).toBe(OPEN)
  })

  it('a spot is as open as the easiest thing trained there', () => {
    const pyramid = spot(agility, 'pyramid')
    // Agility Pyramid starts at 30; the higher method at 70. At 35 the spot is usable.
    expect(spotView(pyramid, { levels: { Agility: 35 } }).ways.map((w) => w.state)).toContain(LOCKED)
    expect(spotView(pyramid, { levels: { Agility: 35 } }).state).not.toBe(LOCKED)
  })
})

describe('farming routes', () => {
  it('keeps the order and leaves out stops the player cannot use, saying why', () => {
    const full = farming.routes.find((r) => r.id === 'full')
    const { stops, skipped } = routeFor(farming, full, { levels: { Farming: 45 }, confirmations: { [ARM]: 'missing' } })
    expect(stops.map((s) => s.number)).toEqual(stops.map((_, i) => i + 1))
    expect(stops.some((s) => s.spot.id === 'farming-guild')).toBe(false)
    expect(skipped.map((s) => s.spot.id)).toEqual(expect.arrayContaining(['farming-guild', 'troll-stronghold']))
    const order = full.stops.filter((id) => stops.some((s) => s.spot.id === id))
    expect(stops.map((s) => s.spot.id)).toEqual(order)
  })

  it('says what a stop grows at a level, and nothing below the first crop', () => {
    const f = patchesAt(spot(farming, 'falador'), 32)
    expect(f.find((p) => p.kind === 'herb').crop.name).toBe('Ranarr')
    expect(f.find((p) => p.kind === 'tree').crop.name).toBe('Willow')
    expect(patchesAt(spot(farming, 'falador'), 5).every((p) => p.crop === null)).toBe(true)
  })

  it('adds up the XP of a pass over the stops', () => {
    const level = 99
    const stops = [spot(farming, 'falador'), spot(farming, 'ardougne')]
    const r = runSummary(stops, level)
    expect(r.patches).toBe(3)
    expect(r.xp).toBeGreaterThan(1995 * 2)
  })
})

describe('agility best now', () => {
  it('picks the course that gives the most XP an hour at the level among the ones that can be used', () => {
    const best = bestNow(agility, 95, { levels: { Agility: 95 } })
    expect(best.method.skill).toBe('Agility')
    expect(best.method.minLevel).toBeLessThanOrEqual(95)
    expect(best.xpPerHour).toBeGreaterThan(0)
    expect(bestNow(agility, null)).toBeNull()
  })

  it('puts a faster course that needs something unconfirmed beside the best one, never in its place', () => {
    const r = bestNow(agility, 50, { levels: { Agility: 50 } })
    expect(r.unconfirmed).toBeUndefined()
    // A note (such as an entry fee) is shown but is nothing to confirm.
    expect(requirementsFor(r.method).filter((x) => x.kind !== 'note')).toEqual([])
    if (r.better) {
      expect(r.better.xpPerHour).toBeGreaterThan(r.xpPerHour)
      expect(r.better.needs.length).toBeGreaterThan(0)
    }
  })

  it('does not suggest a course a confirmed missing quest rules out', () => {
    const open = bestNow(agility, 99, { levels: { Agility: 99 } })
    const blocked = bestNow(agility, 99, { levels: { Agility: 99 }, confirmations: { 'unlock:hallowed-sepulchre-access': 'missing' } })
    if (open.method.id.startsWith('agility-sepulchre')) expect(blocked.method.id).not.toMatch(/sepulchre/)
  })
})

describe('the plan', () => {
  it('turns a farming run into numbered steps saying what to plant and how to get there', () => {
    const plan = planFor(farming, { ctx: { levels: { Farming: 50 } }, level: 50, routeId: 'standard' })
    expect(plan.kind).toBe('run')
    expect(plan.steps.map((s) => s.number)).toEqual(plan.steps.map((_, i) => i + 1))
    const falador = plan.steps.find((s) => s.spot.id === 'falador')
    expect(falador.doing.map((d) => d.text)).toEqual(['Plant Avantoe', 'Plant Maple'])
    expect(falador.reach[0]).toBe('Falador Teleport')
    expect(plan.summary.patches).toBe(10)
  })

  it('leaves out a stop where nothing can be planted yet, and says what it needs', () => {
    // Level 12: herbs grow (from 9) but a tree patch (from 15) has nothing to plant.
    const plan = planFor(farming, { ctx: { levels: { Farming: 12 } }, level: 12, routeId: 'standard' })
    expect(plan.steps.some((s) => s.spot.id === 'lumbridge')).toBe(false)
    const out = plan.skipped.find((x) => x.spot.id === 'lumbridge')
    expect(out.why).toBe('Needs 15 Farming')
    // It still shows in the run, in its place, marked as not open yet.
    const idx = plan.list.findIndex((x) => x.id === 'lumbridge')
    expect(plan.list[idx].later).toBe(true)
    expect(plan.list.map((x) => x.id)).toEqual(farming.routes.find((r) => r.id === 'standard').stops)
    // A stop with something to plant stays, its other patches marked as not yet.
    const falador = plan.steps.find((s) => s.spot.id === 'falador')
    expect(falador.doing.find((d) => d.label === 'Trees').locked).toBe(true)
    expect(plan.steps.map((s) => s.number)).toEqual(plan.steps.map((_, i) => i + 1))
  })

  it('walks an Agility player through the levels, one course for each stretch', () => {
    const plan = planFor(agility, { ctx: { levels: { Agility: 1 } }, level: 1 })
    expect(plan.kind).toBe('path')
    expect(plan.steps[0].when).toBe('Levels 1 to 9')
    expect(plan.steps.at(-1).when).toMatch(/to 99$/)
    // Each stretch starts where the last one ended.
    const from = plan.steps.map((s) => Number(s.when.match(/(\d+)/)[1]))
    expect(from).toEqual([...from].sort((a, b) => a - b))
  })

  it('starts the path at the level the player is at', () => {
    const plan = planFor(agility, { ctx: { levels: { Agility: 60 } }, level: 60 })
    expect(plan.steps[0].when).toMatch(/^Levels 60 /)
  })
})
