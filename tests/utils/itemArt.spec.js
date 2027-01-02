import { describe, expect, it } from 'vitest'
import { artWidth, itemArt } from '@/utils/geFormat'

describe('itemArt', () => {
  it('asks for the wiki\'s large drawing beside the small icon file', () => {
    expect(decodeURIComponent(itemArt('Scythe of Vitur (uncharged).png', 'Scythe of vitur (uncharged)'))).toMatch(/Scythe_of_Vitur_\(uncharged\)_detail\.png$/)
    expect(decodeURIComponent(itemArt('Abyssal whip.png', 'Abyssal whip'))).toMatch(/Abyssal_whip_detail\.png$/)
  })

  it('works from the item name when the icon file is not known', () => {
    expect(decodeURIComponent(itemArt('', 'Twisted bow'))).toMatch(/Twisted_bow_detail\.png$/)
  })

  it('asks for the width needed, doubled for sharp screens, and never more than the largest kept', () => {
    expect([20, 28, 32].map(artWidth)).toEqual([64, 64, 64])
    expect([36, 40, 48].map(artWidth)).toEqual([96, 96, 96])
    expect([56, 64].map(artWidth)).toEqual([128, 128])
    expect([96].map(artWidth)).toEqual([192])
    expect([120, 400].map(artWidth)).toEqual([256, 256])
    expect(itemArt('', 'Twisted bow', 28)).toContain('/images/w64/')
    expect(itemArt('', 'Twisted bow', 96)).toContain('/images/w192/')
  })
})
