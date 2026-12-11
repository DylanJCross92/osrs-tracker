// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { completionFor, vTabComplete } from '@/directives/tabComplete'

const players = [{ displayName: 'Iron Statoil', username: 'iron statoil' }, { displayName: 'statoil', username: 'statoil' }, { displayName: 'Stat Man', username: 'stat man' }]
const Box = {
  directives: { tabComplete: vTabComplete },
  props: { list: { type: Array, default: () => [] } },
  data: () => ({ name: '', filled: null }),
  template: `<div><input v-model="name" v-tab-complete="list" @tabcomplete="filled = $event.detail" /></div>`,
}

let w
const make = (list = players) => {
  w = mount(Box, { props: { list }, attachTo: document.body })
  w.find('input').element.focus()
  return w
}
const press = (key, init = {}) => {
  const e = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true, ...init })
  w.find('input').element.dispatchEvent(e)
  return e.defaultPrevented
}
const ghost = () => w.element.querySelector('tg-rest')?.textContent || ''

describe('Tab-to-fill in player name boxes', () => {
  afterEach(() => w?.unmount())

  it('completes the first suggestion that starts with what is typed', () => {
    expect(completionFor('STAT', players).name).toBe('statoil')
    expect(completionFor('stat_', players).name).toBe('Stat Man')
    expect(completionFor('iron-st', players).name).toBe('Iron Statoil')
    expect(completionFor('oil', players)).toBeNull()
    expect(completionFor('  ', players)).toBeNull()
    // Already a whole name: Tab should move on, not turn it into a longer one.
    expect(completionFor('statoil', [{ username: 'statoilfan' }, { username: 'statoil' }])).toBeNull()
  })

  it('shows the rest in grey and fills it on Tab, telling the page which player', async () => {
    make()
    await w.find('input').setValue('stato')
    expect(ghost()).toBe('il')
    expect(press('Tab')).toBe(true)
    await w.vm.$nextTick()
    expect(w.vm.name).toBe('statoil')
    expect(w.vm.filled).toEqual(players[1])
    expect(ghost()).toBe('')
    // Nothing left to fill: the next Tab is the browser's own.
    expect(press('Tab')).toBe(false)
  })

  it('fills when the suggestions arrive after the typing, and on the right arrow', async () => {
    make([])
    await w.find('input').setValue('Stat M')
    expect(press('Tab')).toBe(false)
    await w.setProps({ list: players })
    expect(ghost()).toBe('an')
    expect(press('ArrowRight')).toBe(true)
    expect(w.vm.name).toBe('Stat Man')
  })

  it('lines up with the typed text where the browser counts the padding as border (Firefox)', async () => {
    make()
    const input = w.find('input')
    Object.assign(input.element.style, { borderLeft: '1px solid', borderRight: '1px solid', paddingLeft: '38px', paddingRight: '36px' })
    for (const [key, value] of Object.entries({ offsetLeft: 0, offsetWidth: 308, clientLeft: 39, clientWidth: 232 })) Object.defineProperty(input.element, key, { value })
    await input.setValue('stato')
    const { style } = w.element.querySelector('tab-ghost')
    expect([style.left, style.paddingLeft, style.width]).toEqual(['1px', '38px', '306px'])
  })

  it('leaves Shift+Tab, a cursor in the middle and an unfocused box alone', async () => {
    make()
    const input = w.find('input')
    await input.setValue('stato')
    expect(press('Tab', { shiftKey: true })).toBe(false)
    input.element.setSelectionRange(1, 1)
    expect(press('Tab')).toBe(false)
    input.element.setSelectionRange(5, 5)
    input.element.blur()
    expect(ghost()).toBe('')
    expect(press('Tab')).toBe(false)
    expect(w.vm.name).toBe('stato')
  })
})
