import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WrappedExamples from '@/components/wrapped/WrappedExamples.vue'

describe('Wrapped page: the example slides', () => {
  const w = mount(WrappedExamples, { props: { year: 2026 } })
  const cards = w.findAll('.wlx-fan > li')

  it('shows every slide the story can have after the start, bosses and clues among them', () => {
    expect(cards).toHaveLength(10)
  })

  it('promises no more than a real slide of that year can say about bosses and clues', () => {
    expect(w.text()).toContain('boss kills, all time')
    expect(w.text()).not.toContain('boss kills this year')
    const later = mount(WrappedExamples, { props: { year: 2027 } })
    expect(later.text()).toContain('boss kills this year')
    expect(later.text()).toContain('clue scrolls this year')
  })

  it('marks every one as an example, and names it for screen readers', () => {
    expect(w.findAll('.wlx-eg')).toHaveLength(10)
    expect(w.findAll('.wlx-sr').map((s) => s.text())[0]).toBe('XP gained: Your whole year in one number, month by month.')
  })

  it('brings a slide forward on focus and says what it is', async () => {
    await cards[7].trigger('focus')
    expect(cards[7].classes()).toContain('is-up')
    expect(w.find('.wlx-cap').text()).toContain('Boss log')
    await cards[7].trigger('blur')
    expect(w.find('.wlx-cap').text()).toContain('Point at a slide')
  })
})
