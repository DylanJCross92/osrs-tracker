import { describe, expect, it } from 'vitest'
import { breadcrumbList } from '../../server/src/utils/breadcrumbs.js'

// Search Console reported 'Missing field "item" (in "itemListElement")': a crumb with no address.
describe('breadcrumbList', () => {
  it('numbers the crumbs and gives each one its address', () => {
    const list = breadcrumbList([
      { name: 'Grand Exchange', url: 'https://tickgains.com/items' },
      { name: 'Abyssal whip', url: 'https://tickgains.com/items/abyssal-whip' },
    ])
    expect(list['@type']).toBe('BreadcrumbList')
    expect(list.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Grand Exchange', item: 'https://tickgains.com/items' },
      { '@type': 'ListItem', position: 2, name: 'Abyssal whip', item: 'https://tickgains.com/items/abyssal-whip' },
    ])
  })

  it('leaves out a crumb that has no page, and renumbers', () => {
    const list = breadcrumbList([
      { name: 'Grand Exchange', url: 'https://tickgains.com/items' },
      { name: 'Weapons' },
      { name: 'Abyssal whip', url: 'https://tickgains.com/items/abyssal-whip' },
    ])
    expect(list.itemListElement.map((c) => c.name)).toEqual(['Grand Exchange', 'Abyssal whip'])
    expect(list.itemListElement.map((c) => c.position)).toEqual([1, 2])
    for (const c of list.itemListElement) expect(c.item).toBeTruthy()
  })

  it('lets only the last crumb go without an address', () => {
    const list = breadcrumbList([{ name: 'Grand Exchange', url: 'https://tickgains.com/items' }, { name: 'Here' }])
    expect(list.itemListElement[1]).toEqual({ '@type': 'ListItem', position: 2, name: 'Here' })
  })
})
