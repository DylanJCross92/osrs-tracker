import { describe, it, expect } from 'vitest'
import { tooltipPosition } from '@/utils/tooltipPosition'

const viewport = { width: 1000, height: 700 }
const tip = { width: 200, height: 40 }
const at = (left, top, w = 60, h = 20) => ({ left, top, right: left + w, bottom: top + h })

describe('tooltipPosition', () => {
  it('centres the tip above its target', () => {
    const p = tooltipPosition(at(470, 300), tip, viewport)
    expect(p).toEqual({ left: 400, top: 252, below: false })
  })
  it('goes below when there is no room above', () => {
    const p = tooltipPosition(at(470, 20), tip, viewport)
    expect(p.below).toBe(true)
    expect(p.top).toBe(48)
  })
  it('stays inside the sides of the screen', () => {
    expect(tooltipPosition(at(0, 300), tip, viewport).left).toBe(8)
    expect(tooltipPosition(at(960, 300), tip, viewport).left).toBe(792)
  })
  it('copes with a tip wider than the screen', () => {
    expect(tooltipPosition(at(10, 300), { width: 2000, height: 40 }, viewport).left).toBe(8)
  })
})
