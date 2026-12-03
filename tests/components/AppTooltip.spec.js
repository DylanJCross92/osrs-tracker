// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AppTooltip from '@/components/AppTooltip.vue'

describe('AppTooltip around something with its own note', () => {
  let tip
  let card
  const over = (node) => node.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  const settle = async () => {
    vi.advanceTimersByTime(300)
    await nextTick()
    await nextTick()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    document.body.innerHTML = '<div id="card" title="Choose a method"><span id="plain">Mine</span><span data-own-tip><i id="chip">rates</i></span></div>'
    card = document.getElementById('card')
    tip = mount(AppTooltip, { attachTo: document.body.appendChild(document.createElement('div')) })
  })
  afterEach(() => {
    tip.unmount()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('goes away over the inner note and comes back on the rest of the card', async () => {
    over(document.getElementById('plain'))
    await settle()
    expect(tip.text()).toBe('Choose a method')

    over(document.getElementById('chip'))
    await settle()
    expect(tip.text()).toBe('')
    expect(card.getAttribute('title')).toBe('Choose a method')

    over(document.getElementById('plain'))
    await settle()
    expect(tip.text()).toBe('Choose a method')
  })

  it('never starts when the pointer arrives straight on the inner note', async () => {
    over(document.getElementById('chip'))
    await settle()
    expect(tip.text()).toBe('')
  })
})
