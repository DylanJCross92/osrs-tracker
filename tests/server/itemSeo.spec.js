import { describe, expect, it } from 'vitest'
import { itemFaq, itemFigures, priceTime, similarItems } from '../../server/src/utils/itemSeo.js'

const whip = { name: 'Abyssal whip', slug: 'abyssal-whip', members: true, limit: 70, price: 756_686, high: 770_013, low: 743_358, highAlch: 72_000, alchProfit: -698_200, volume: 2100, change1: 1.2, change7: 13.4, change30: null, flip: { margin: 11_255, roi: 1.5 }, updatedAt: '2026-12-14T10:32:05.000Z' }

describe('what an item page states about its price', () => {
  it('dates the figures and leaves out the ones there are none for', () => {
    expect(priceTime(whip.updatedAt)).toBe('14 December 2026 at 10:32 UTC')
    expect(priceTime(null)).toBe('')
    const rows = Object.fromEntries(itemFigures(whip))
    expect(rows['Current price']).toBe('756,686 gp')
    expect(rows['Flip margin after tax']).toBe('+11,255 gp (+1.5%)')
    expect(rows['Change over 7 days']).toBe('+13.4%')
    expect(rows).not.toHaveProperty('Change over 30 days')
    expect(Object.keys(Object.fromEntries(itemFigures({ name: 'Thing', price: null, members: false })))).toEqual(['Item type'])
  })

  it('answers the common questions from those figures', () => {
    const faq = itemFaq(whip)
    expect(faq.map((f) => f.q)).toEqual(['How much is Abyssal whip worth in OSRS?', 'What is the Grand Exchange buy limit for Abyssal whip?', 'Can you make money flipping Abyssal whip?', 'What is the high alch value of Abyssal whip?'])
    expect(faq[0].a).toContain('As of 14 December 2026 at 10:32 UTC, Abyssal whip is worth about 756,686 gp')
    expect(faq[2].a).toContain('787,850 gp every 4 hours')
    expect(faq[3].a).toContain('loses about 698,200 gp')
    expect(itemFaq({ ...whip, flip: { margin: -50, roi: -1 } })[2].a).toContain('Not at these prices')
    expect(itemFaq({ name: 'Thing', price: null })).toEqual([])
  })

  it('leads on to items with a like name', () => {
    const items = [
      { name: 'Abyssal whip', slug: 'abyssal-whip', volume: 9 },
      { name: 'Abyssal dagger', slug: 'abyssal-dagger', volume: 50 },
      { name: 'Frozen abyssal whip', slug: 'frozen-abyssal-whip', volume: 1 },
      { name: 'Prayer potion(4)', slug: 'prayer-potion-4', volume: 99 },
    ]
    expect(similarItems(items, whip)).toEqual(['Frozen abyssal whip', 'Abyssal dagger'])
    expect(similarItems([...items, { name: 'Prayer potion(1)', slug: 'prayer-potion-1', volume: 2 }], items[3])).toEqual(['Prayer potion(1)'])
    expect(similarItems(undefined, whip)).toEqual([])
  })
})
