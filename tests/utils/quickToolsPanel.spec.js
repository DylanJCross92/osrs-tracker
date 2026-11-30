import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

// The route is all the panel reads from vue-router (the page it is on, for "Pin this page").
vi.mock('vue-router', () => ({ useRoute: () => ({ fullPath: '/quests' }), useRouter: () => ({ push: vi.fn() }), RouterLink: { props: ['to'], template: '<a><slot /></a>' } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))

import QuickTools from '@/components/tools/QuickTools.vue'
import { useQuickTools } from '@/composables/useQuickTools'

const mountPanel = () => mount(QuickTools, { attachTo: document.body, global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } })
const press = (key, opts = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts }))

describe('Quick tools panel', () => {
  beforeEach(() => {
    localStorage.clear()
    useQuickTools().close()
    document.body.innerHTML = ''
  })

  it('shows only the button until it is opened, then lists every tool', async () => {
    const w = mountPanel()
    expect(w.find('.qt-fab').exists()).toBe(true)
    expect(w.find('.qt-panel').exists()).toBe(false)
    await w.find('.qt-fab').trigger('click')
    expect(w.find('.qt-panel').exists()).toBe(true)
    expect(w.findAll('.qt-tab').map((t) => t.text())).toEqual(['XP table', 'Combat', 'Prices', 'Quests', 'Timers', 'Players', 'Pinned'])
    // The tools sit in a bar below the tool in use, so they stay put when the tool changes.
    expect(w.find('.qt-tools').exists()).toBe(true)
    const html = w.find('.qt-panel').html()
    expect(html.indexOf('qt-body')).toBeLessThan(html.indexOf('qt-tools'))
    expect(w.find('.qt-fab').attributes('aria-expanded')).toBe('true')
    w.unmount()
  })

  it('opens and closes with the K key, but not while typing', async () => {
    const w = mountPanel()
    press('k')
    await flushPromises()
    expect(w.find('.qt-panel').exists()).toBe(true)
    press('k')
    await flushPromises()
    expect(w.find('.qt-panel').exists()).toBe(false)

    const box = document.createElement('input')
    document.body.appendChild(box)
    box.focus()
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }))
    await flushPromises()
    expect(w.find('.qt-panel').exists()).toBe(false)

    press('k', { ctrlKey: true })
    await flushPromises()
    expect(w.find('.qt-panel').exists()).toBe(true)
    w.unmount()
  })

  it('closes with Escape and remembers the tool that was last used', async () => {
    const w = mountPanel()
    await w.find('.qt-fab').trigger('click')
    await w.findAll('.qt-tab')[3].trigger('click')
    expect(w.findAll('.qt-tab')[3].classes()).toContain('on')
    await w.find('.qt-panel').trigger('keydown', { key: 'Escape' })
    expect(w.find('.qt-panel').exists()).toBe(false)
    expect(JSON.parse(localStorage.getItem('tickgains-quick-tools-v1')).tool).toBe('quests')
    await w.find('.qt-fab').trigger('click')
    expect(w.findAll('.qt-tab')[3].classes()).toContain('on')
    w.unmount()
  })

  it('looks up XP for a level in the first tool', async () => {
    const w = mountPanel()
    await w.find('.qt-fab').trigger('click')
    await w.findAll('.qt-tab')[0].trigger('click')
    // Each tool is loaded the first time it is shown.
    await vi.waitFor(() => expect(w.findAll('.qtx .qt-input').length).toBeGreaterThan(1))
    const boxes = w.findAll('.qtx .qt-input')
    await boxes[0].setValue('75')
    expect(boxes[1].element.value).toBe('1,210,421')
    await boxes[1].setValue('13m')
    expect(boxes[0].element.value).toBe('98')
    w.unmount()
  })

  it('pins a page, keeps timers, and saves them', async () => {
    const q = useQuickTools()
    expect(q.addPin('/quests', 'Quest tracker')).toBe(true)
    expect(q.addPin('/quests', 'again')).toBe(false)
    expect(q.addPin('https://evil.example', 'x')).toBe(false)
    expect(q.pins.value).toEqual([{ path: '/quests', label: 'Quest tracker' }])
    expect(q.startTimer({ id: 'herbs', label: 'Herb patch', minutes: 80 })).toBe(true)
    expect(q.timers.value[0].left).toBeGreaterThan(79 * 60_000)
    expect(q.readyCount.value).toBe(0)
    await flushPromises()
    const stored = JSON.parse(localStorage.getItem('tickgains-quick-tools-v1'))
    expect(stored.pins).toHaveLength(1)
    expect(stored.timers[0].id).toBe('herbs')
    q.removeTimer('herbs')
    expect(q.timers.value).toHaveLength(0)
    q.removePin('/quests')
    expect(q.pins.value).toHaveLength(0)
  })

  it('shows, hides and reorders the tools from the settings', async () => {
    const w = mountPanel()
    await w.find('.qt-fab').trigger('click')
    await w.find('[aria-label="Choose and reorder the tools"]').trigger('click')
    expect(w.find('.qts').exists()).toBe(true)
    expect(w.find('#qt-title').text()).toBe('Tool settings')

    // Hide Prices: it leaves the bar.
    await w.find('input[aria-label="Show Prices"]').setValue(false)
    expect(w.findAll('.qt-tab').map((t) => t.text())).not.toContain('Prices')
    // Move Pinned up one place: it moves in the bar too.
    await w.find('button[aria-label="Move Pinned up"]').trigger('click')
    expect(w.findAll('.qt-tab').map((t) => t.text())).toEqual(['XP table', 'Combat', 'Quests', 'Timers', 'Pinned', 'Players'])
    expect(JSON.parse(localStorage.getItem('tickgains-quick-tools-v1')).hidden).toEqual(['prices'])

    await w.find('.qts .qt-text-btn').trigger('click')
    expect(w.findAll('.qt-tab').map((t) => t.text())).toEqual(['XP table', 'Combat', 'Prices', 'Quests', 'Timers', 'Players', 'Pinned'])
    w.unmount()
  })

  it('cannot hide the last tool that is shown', () => {
    const q = useQuickTools()
    q.resetTools()
    for (const id of ['combat', 'prices', 'quests', 'timers', 'players', 'pinned']) expect(q.setShown(id, false)).toBe(true)
    expect(q.visibleTools.value.map((t) => t.id)).toEqual(['xp'])
    expect(q.setShown('xp', false)).toBe(false)
    expect(q.visibleTools.value).toHaveLength(1)
    q.resetTools()
    expect(q.visibleTools.value).toHaveLength(7)
  })

  it('reorders a tool by dragging its handle, and puts it back on Escape', async () => {
    const w = mountPanel()
    await w.find('.qt-fab').trigger('click')
    await w.find('[aria-label="Choose and reorder the tools"]').trigger('click')
    useQuickTools().resetTools()
    await flushPromises()
    const pointer = (type, y) => window.dispatchEvent(new MouseEvent(type, { clientY: y }))
    const grab = (name, y) => w.find(`button[aria-label="Drag ${name} to reorder"]`).element.dispatchEvent(new MouseEvent('pointerdown', { clientY: y, button: 0, bubbles: true, cancelable: true }))

    // Drag XP table (first) two rows down (rows count as 40px tall when the browser cannot measure them).
    grab('XP table', 100)
    pointer('pointermove', 185)
    await flushPromises()
    expect(w.find('.qts-list li').classes()).toContain('dragging')
    pointer('pointerup', 185)
    await flushPromises()
    expect(w.findAll('.qt-tab').map((t) => t.text())).toEqual(['Combat', 'Prices', 'XP table', 'Quests', 'Timers', 'Players', 'Pinned'])

    // Drag it again, then press Escape: nothing moves and the panel stays open.
    grab('Pinned', 300)
    pointer('pointermove', 100)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    pointer('pointerup', 100)
    await flushPromises()
    expect(w.findAll('.qt-tab').map((t) => t.text())).toEqual(['Combat', 'Prices', 'XP table', 'Quests', 'Timers', 'Players', 'Pinned'])
    expect(w.find('.qt-panel').exists()).toBe(true)
    w.unmount()
  })
})
