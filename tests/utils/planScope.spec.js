import { describe, expect, it } from 'vitest'
import { ALL, needsPicker, planPlayers, plansFor } from '@/utils/planScope'

const plan = (id, rsn) => ({ id, name: `Plan ${id}`, player: rsn ? { rsn } : {} })
const plans = [plan(1, 'sedz'), plan(2, 'khint'), plan(3, 'Khint'), plan(4, ''), plan(5, 'Lynx Titan')]

describe('planPlayers', () => {
  it('lists each player once, the viewer first, then the rest by their plans', () => {
    expect(planPlayers(plans, 'Lynx_Titan').map((p) => [p.name, p.count])).toEqual([['Lynx Titan', 1], ['khint', 2], ['sedz', 1]])
  })
  it('includes the viewer when they have no plans but others do', () => {
    expect(planPlayers(plans, 'Zezima')[0]).toMatchObject({ name: 'Zezima', count: 0 })
  })
  it('has no players when no plan is for one', () => {
    expect(planPlayers([plan(1, '')], 'sedz')).toEqual([])
    expect(needsPicker(planPlayers([plan(1, 'sedz'), plan(2, '')], 'sedz'))).toBe(false)
  })
  it('needs the picker for plans of more than one player', () => {
    expect(needsPicker(planPlayers(plans, 'sedz'))).toBe(true)
  })
})

describe('plansFor', () => {
  it("lists the viewer's plans and those for no player by default", () => {
    expect(plansFor(plans, '', 'sedz').map((p) => p.id)).toEqual([1, 4])
  })
  it("lists another player's, ignoring spelling", () => {
    expect(plansFor(plans, 'khint', 'sedz').map((p) => p.id)).toEqual([2, 3, 4])
    expect(plansFor(plans, 'lynxtitan', 'sedz').map((p) => p.id)).toEqual([4, 5])
  })
  it('lists everything for all players, and when there is nobody to filter by', () => {
    expect(plansFor(plans, ALL, 'sedz')).toHaveLength(5)
    expect(plansFor(plans, '', '')).toHaveLength(5)
  })
})
