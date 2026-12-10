// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ItemFlipCalc from '@/components/items/ItemFlipCalc.vue'
import { resetItemTracking } from '@/utils/itemTrack'

const item = { id: 1, name: 'Yew logs', high: 1100, low: 1000, limit: 100 }
const text = (w) => w.find('.gxt-answer').text().replace(/\s+/g, ' ')

beforeEach(() => resetItemTracking())

describe('flip calculator', () => {
  it('starts from the market: buy at the sell price, sell at the buy price, up to the limit', () => {
    const w = mount(ItemFlipCalc, { props: { item } })
    const [qty, buy, sell] = w.findAll('input').map((i) => i.element.value)
    expect([qty, buy, sell]).toEqual(['100', '1,000', '1,100'])
    // 100 x (1100 - 1000 - 22 tax)
    expect(text(w)).toContain('+7,800 gp')
  })

  it('recalculates when a number changes and shows a loss plainly', async () => {
    const w = mount(ItemFlipCalc, { props: { item } })
    await w.findAll('input')[2].setValue('1,010')
    expect(text(w)).toContain('-')
    expect(w.text()).toContain('leave a loss')
  })

  it('warns when the quantity is past the buy limit', async () => {
    const w = mount(ItemFlipCalc, { props: { item } })
    await w.findAll('input')[0].setValue('250')
    expect(w.text()).toContain('3 four-hour windows')
  })

  it('asks for a number instead of working one out from an empty box', async () => {
    const w = mount(ItemFlipCalc, { props: { item } })
    await w.findAll('input')[1].setValue('')
    expect(w.find('.gxt-err').text()).toMatch(/whole number/)
    expect(w.find('.gxt-answer').exists()).toBe(false)
  })

  it('is left out when the item has no price', () => {
    const w = mount(ItemFlipCalc, { props: { item: { ...item, high: null, low: null } } })
    expect(w.find('.gxt-flip').exists()).toBe(false)
  })
})
