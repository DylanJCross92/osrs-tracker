import { describe, expect, it } from 'vitest'
import { isWinter, snowed } from '../../server/src/utils/winter.js'
import { isWinter as siteWinter } from '@/utils/winter'

describe('winter', () => {
  it('runs from 1 December to 5 January, the same on the server and the site', () => {
    const days = { '2026-11-30': false, '2026-12-01': true, '2026-12-31': true, '2027-01-01': true, '2027-01-05': true, '2027-01-06': false, '2027-06-15': false, '2027-12-10': true }
    for (const [day, winter] of Object.entries(days)) {
      const noon = new Date(`${day}T12:00:00Z`)
      expect([day, isWinter(noon), siteWinter(noon)]).toEqual([day, winter, winter])
    }
  })

  it('lays a drift behind what is on a share picture, without changing the original', () => {
    const tree = { type: 'div', props: { style: { color: 'red' }, children: [{ type: 'div', props: { children: 'name' } }] } }
    const out = snowed(tree, { width: 480 })
    const [drift, name] = out.props.children
    expect(out.props.children).toHaveLength(2)
    expect(drift.type).toBe('svg')
    expect(drift.props).toMatchObject({ width: 480, height: 17, style: { position: 'absolute', bottom: 0 } })
    expect(name.props).toMatchObject({ children: 'name', style: { position: 'relative' } })
    expect(out.props.style).toEqual({ color: 'red', position: 'relative' })
    expect(tree.props.children[0].props.style).toBeUndefined()
  })
})
