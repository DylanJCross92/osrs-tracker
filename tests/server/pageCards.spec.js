import { describe, expect, it } from 'vitest'
import { PRESETS } from '../../src/utils/resolutions.js'
import { RESOLUTION_PRESET_TITLES, calculatorCard, goalCard, methodCard, methodHubCard, planGuideCard, resolutionChip, resolutionsCard, resolutionsPersonalCard } from '../../server/src/utils/pageCards.js'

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

  it('resolutions: the preset titles are the page\'s', () => {
    expect(Object.entries(RESOLUTION_PRESET_TITLES)).toEqual(PRESETS.map((p) => [p.id, p.title]))
  })

  it('resolutions: a goal in the link becomes a chip, with the skill\'s icon for a skill', () => {
    expect(resolutionChip('max-cape')).toEqual({ label: 'Max cape' })
    expect(resolutionChip('s-slayer')).toEqual({ skill: 'Slayer', label: '99' })
    expect(resolutionChip('s-slayer.20270601')).toEqual({ skill: 'Slayer', label: '99' })
    expect(resolutionChip('g-mining-13034431')).toEqual({ skill: 'Mining', label: '99' })
    expect(resolutionChip('g-mining-13000000')).toEqual({ skill: 'Mining', label: '13M' })
    expect(resolutionChip('g-herblore-5346332')).toEqual({ skill: 'Herblore', label: '90' })
    expect(resolutionChip('i_twisted-bow_10')).toEqual({ label: 'Twisted Bow' })
    expect(resolutionChip('s-nothing')).toBeNull()
    expect(resolutionChip('<script>')).toBeNull()
  })

  it('resolutions: one person\'s picture says only what the link says', () => {
    const c = resolutionsPersonalCard({ u: 'Zezima', r: 'max-cape,s-slayer,i_twisted-bow,nope', year: 2027 })
    expect(c.title).toBe("Zezima's 2027 OSRS resolutions")
    expect(c.chips).toEqual([{ label: 'Max cape' }, { skill: 'Slayer', label: '99' }, { label: 'Twisted Bow' }])
    expect(c.subtitle).toBe('3 goals for the year. What are yours?')
    expect(JSON.stringify(c)).not.toMatch(/\d+ h|hours/)
    // an odd name is dropped, and a link with no goals gets the plain picture
    expect(resolutionsPersonalCard({ u: '<b>x</b>', r: 's-slayer', year: 2027 }).title).toBe('My 2027 OSRS resolutions')
    expect(resolutionsPersonalCard({ u: 'Zezima', r: '', year: 2027 })).toEqual(resolutionsCard(2027))
  })
})
