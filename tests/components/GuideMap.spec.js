// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { FARMING_GUIDE } from '@/data/guides/farming'
import { spotViews, routeFor } from '@/utils/guides'
import GuideMap from '@/components/guides/GuideMap.vue'

const ctx = { levels: { Farming: 40 }, confirmations: {} }

describe('guide map', () => {
  it('draws a pin for every spot, and marks the ones the player cannot use yet', () => {
    const views = spotViews(FARMING_GUIDE, ctx)
    const w = mount(GuideMap, { props: { views } })
    const pins = w.findAll('.gd-pin')
    expect(pins.length).toBe(FARMING_GUIDE.spots.length)
    const guild = w.find('[aria-label^="Farming Guild"]')
    expect(guild.classes()).toContain('is-locked')
    expect(w.find('[aria-label^="Falador"]').classes()).toContain('is-open')
  })

  it('tells the page which pin was picked, and shows the number of a route stop', async () => {
    const views = spotViews(FARMING_GUIDE, ctx)
    const route = FARMING_GUIDE.routes.find((r) => r.id === 'standard')
    const { stops } = routeFor(FARMING_GUIDE, route, ctx)
    const w = mount(GuideMap, { props: { views, stops } })
    await w.find('[aria-label^="Falador"]').trigger('click')
    expect(w.emitted('select')[0]).toEqual(['falador'])
    expect(w.findAll('.gd-pin.has-step').length).toBe(stops.length)
  })

  it('only draws the pins inside the zoomed part of the map', () => {
    const views = spotViews(FARMING_GUIDE, ctx)
    const all = mount(GuideMap, { props: { views, focus: 'all' } }).findAll('.gd-pin').length
    const near = mount(GuideMap, { props: { views, focus: 'mainland' } }).findAll('.gd-pin').length
    expect(near).toBeLessThan(all)
    expect(near).toBeGreaterThan(5)
  })
})
