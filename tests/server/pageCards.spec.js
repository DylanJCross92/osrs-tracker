import { describe, expect, it } from 'vitest'
import { calculatorCard, goalCard, methodCard, methodHubCard, planGuideCard, resolutionsCard } from '../../server/src/utils/pageCards.js'

describe('page cards', () => {
  it('plan guide: the page numbers, one chip per skill, how many are not shown', () => {
    const page = { name: 'Max cape', short: 'Every skill to 99.', totalXp: 312825190, hoursText: '1,895 h', daysAt: [{ hoursPerDay: 2, days: '948' }], gpText: '-609.2M gp', skills: Array.from({ length: 24 }, (_, i) => ({ skill: `S${i}`, to: 99 })) }
    const c = planGuideCard(page)
    expect(c.tiles.map((t) => t.value)).toEqual(['312.8M', '1,895 h', '948 days', '-609.2M'])
    expect(c.tiles[3].tone).toBe('cost')
    expect(c.chips).toHaveLength(24)
    expect(c.more).toBe(12)
  })

  it('method and hub cards carry the rate, the gp and the skill icon', () => {
    const m = { skill: 'Hunter', name: 'Chins', levels: '63+', rateText: '85K-220K', gpText: '+650K gp/h', intensity: 'Medium' }
    const c = methodCard(m)
    expect(c.skill).toBe('Hunter')
    expect(c.tiles[1]).toMatchObject({ value: '+650K/h', tone: 'gain' })
    const hub = methodHubCard({ skill: 'Hunter', methods: [{ minLevel: 1, avgRate: 10, rateText: '10' }, { minLevel: 5, avgRate: 90, rateText: '90K' }] })
    expect(hub.tiles[1].value).toBe('90K')
  })

  it('calculator cards use the 1 to 99 numbers, and a goal card its own', () => {
    const goal = { skill: 'Ranged', label: '50 to 99', path: '/calculators/ranged/50-to-99', xp: 12933098, routes: [{ id: 'fast', hoursText: '14.5 h', gpText: '-70.4M gp' }] }
    expect(goalCard(goal).title).toBe('Ranged 50 to 99')
    expect(goalCard(goal).tiles.map((t) => t.value)).toEqual(['12.9M', '14.5 h', '-70.4M'])
    expect(calculatorCard({ name: 'Ranged', slug: 'ranged', short: 's' }, goal).title).toBe('Ranged calculator')
    expect(calculatorCard({ name: 'Ranged', slug: 'ranged', short: 's' }, null).tiles).toEqual([])
  })

  it('says what the resolutions page does, with no dates or hours', () => {
    const card = resolutionsCard(2027)
    expect(card.title).toBe('Your 2027 OSRS resolutions')
    expect(card.tiles.map((t) => t.value)).toEqual(['Your goals', 'How to train', 'If it fits 2027'])
    expect(JSON.stringify(card)).not.toMatch(/hours|when you finish|january/i)
  })
})
