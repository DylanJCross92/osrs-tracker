import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
    expect(q.startTimer({ id: 'herbs', label: 'Herb patch', seconds: 4800 })).toBe(true)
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

describe('Timers beside the Tools button', () => {
  beforeEach(() => {
    localStorage.clear()
    useQuickTools().close()
    document.body.innerHTML = ''
  })

  it('counts down in a chip, turns to "is ready" when done, and is dismissed by opening the timers', async () => {
    const q = useQuickTools()
    q.startTimer({ id: 'oak', label: 'Oak', seconds: 5400 })
    const w = mountPanel()
    await flushPromises()
    expect(w.find('.qt-chip').exists()).toBe(true)
    expect(w.find('.qt-chip').classes()).not.toContain('ready')
    expect(w.find('.qt-chip-time').text()).toMatch(/^1 h (29|30) min$/)
    // A timer that has ended turns the chip to ready and rings the button
    q.now.value = Date.now() + 91 * 60_000
    await flushPromises()
    expect(w.find('.qt-chip').classes()).toContain('ready')
    expect(w.find('.qt-chip').text()).toContain('Oak is ready')
    await w.find('.qt-chip-main').trigger('click')
    expect(w.find('.qt-panel').exists()).toBe(true)
    expect(w.find('.qt-chip').exists()).toBe(false)
    q.removeTimer('oak')
    w.unmount()
  })

  it('shows for ten seconds, folds into the button while the timer is far off, and comes back out inside five minutes', async () => {
    vi.useFakeTimers()
    try {
      const q = useQuickTools()
      q.startTimer({ id: 'herbs', label: 'Herb patch', seconds: 5400 })
      const w = mountPanel()
      await flushPromises()
      expect(w.find('.qt-chip').exists()).toBe(true)
      expect(w.find('.qt-fab-timer').exists()).toBe(false)
      vi.advanceTimersByTime(9_000)
      await flushPromises()
      expect(w.find('.qt-chip').exists()).toBe(true)
      vi.advanceTimersByTime(2_000)
      await flushPromises()
      expect(w.find('.qt-chip').exists()).toBe(false)
      expect(w.find('.qt-fab-timer').exists()).toBe(true)
      // Hovering the clock lists the timers (the button has no plain tooltip over it)
      expect(w.find('.qt-fab').attributes('title')).toBeUndefined()
      expect(w.find('.qt-fab-timer .qt-timer-tip').text()).toContain('Herb patch')
      // Under five minutes left: out of the button again, and it stays
      q.now.value = Date.now() + 86 * 60_000
      await flushPromises()
      expect(w.find('.qt-chip').exists()).toBe(true)
      expect(w.find('.qt-fab-timer').exists()).toBe(false)
      q.removeTimer('herbs')
      w.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Recent timers', () => {
  beforeEach(() => {
    localStorage.clear()
    useQuickTools().close()
    document.body.innerHTML = ''
  })

  it('keeps timers made by hand as recent ones, newest first, once each, and not the built-in presets', async () => {
    const q = useQuickTools()
    q.startTimer({ id: 'c-a', label: 'Oak', seconds: 5400 })
    q.startTimer({ id: 'c-b', label: 'Magic', seconds: 2700 })
    q.startTimer({ id: 'c-c', label: 'Oak', seconds: 5400 })
    q.startTimer({ id: 'herbs', label: 'Herb patch', seconds: 4800 })
    expect(q.recent.value).toEqual([{ label: 'Oak', seconds: 5400 }, { label: 'Magic', seconds: 2700 }])
    await flushPromises()
    expect(JSON.parse(localStorage.getItem('tickgains-quick-tools-v1')).recent).toHaveLength(2)
    q.forgetRecent('Magic', 2700)
    expect(q.recent.value).toEqual([{ label: 'Oak', seconds: 5400 }])
    for (const t of [...q.timers.value]) q.removeTimer(t.id)
  })

  it('lists them in the Timers tool, and starting one again restarts it instead of adding a second', async () => {
    const q = useQuickTools()
    q.startTimer({ id: 'c-a', label: 'Oak', seconds: 5400 })
    for (const t of [...q.timers.value]) q.removeTimer(t.id)
    const w = mountPanel()
    q.show('timers')
    await vi.waitFor(() => expect(w.find('.qt-rtimers li').exists()).toBe(true))
    const row = w.findAll('.qt-rtimers li')[0]
    expect(row.text()).toContain('Oak')
    await row.find('.btn').trigger('click')
    await row.find('.btn').trigger('click')
    expect(q.timers.value.filter((t) => t.label === 'Oak')).toHaveLength(1)
    expect(w.findAll('.qt-rtimers li')[0].find('.btn').text()).toBe('Restart')
    for (const t of [...q.timers.value]) q.removeTimer(t.id)
    w.unmount()
  })

  it('picks the type of preset from the site\'s own dropdown', async () => {
    const q = useQuickTools()
    const w = mountPanel()
    q.show('timers')
    await vi.waitFor(() => expect(w.find('.qt-groupbtn').exists()).toBe(true))
    expect(w.find('.qt-groupmenu').exists()).toBe(false)
    expect(w.findAll('.qtt .qt-presets li b').map((b) => b.text())).toContain('Herb patch')
    await w.find('.qt-groupbtn').trigger('click')
    expect(w.find('.qt-groupmenu').exists()).toBe(true)
    const options = w.findAll('.qt-groupmenu button')
    expect(options.map((o) => o.text())).toEqual(['Farming patches\u2713', 'Trees and long grows', 'Combat', 'Resets'].map((t) => t))
    await options[2].trigger('click')
    expect(w.find('.qt-groupmenu').exists()).toBe(false)
    expect(w.find('.qt-groupbtn').text()).toContain('Combat')
    const names = w.findAll('.qtt .qt-presets li b').map((b) => b.text())
    expect(names).toContain('Stamina potion')
    expect(names).not.toContain('Herb patch')
    // Back to the first type for the other tests
    await w.find('.qt-groupbtn').trigger('click')
    await w.findAll('.qt-groupmenu button')[0].trigger('click')
    w.unmount()
  })

  it('changes the length of a recent timer', async () => {
    const q = useQuickTools()
    for (const r of [...q.recent.value]) q.forgetRecent(r.label, r.seconds)
    q.startTimer({ id: 'c-a', label: 'Oak', seconds: 360 })
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    const w = mountPanel()
    q.show('timers')
    await vi.waitFor(() => expect(w.find('.qt-rtimers li').exists()).toBe(true))
    await w.find('.qt-length').trigger('click')
    const box = w.find('.qt-time-edit')
    expect(box.element.value).toBe('6 min')
    await box.setValue('nonsense')
    await box.trigger('keydown.enter')
    expect(w.find('.qt-edit small').exists()).toBe(true)
    await box.setValue('5m 30s')
    await box.trigger('keydown.enter')
    expect(q.recent.value).toEqual([{ label: 'Oak', seconds: 330 }])
    expect(w.find('.qt-time-edit').exists()).toBe(false)
    expect(w.find('.qt-length').text()).toContain('5 min 30 s')
    // Escape leaves it as it was
    await w.find('.qt-length').trigger('click')
    await w.find('.qt-time-edit').setValue('1h')
    await w.find('.qt-time-edit').trigger('keydown.esc')
    expect(q.recent.value).toEqual([{ label: 'Oak', seconds: 330 }])
    w.unmount()
  })

  it('makes your own timer from the + window', async () => {
    const q = useQuickTools()
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    const w = mountPanel()
    q.show('timers')
    await vi.waitFor(() => expect(w.find('.qt-add').exists()).toBe(true))
    expect(document.querySelector('.qt-modal')).toBeNull()
    await w.find('.qt-add').trigger('click')
    const modal = () => document.querySelector('.qt-modal')
    expect(modal()).not.toBeNull()
    const [name, time] = modal().querySelectorAll('input')
    name.value = 'Hops'
    name.dispatchEvent(new Event('input'))
    time.value = 'soon'
    time.dispatchEvent(new Event('input'))
    modal().dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(modal().querySelector('[role=alert]')).not.toBeNull()
    // The message goes as soon as the field is cleared or changed
    time.value = ''
    time.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(modal().querySelector('[role=alert]')).toBeNull()
    time.value = '1m 30s'
    time.dispatchEvent(new Event('input'))
    modal().dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(modal()).toBeNull()
    expect(q.timers.value.some((x) => x.label === 'Hops')).toBe(true)
    expect(q.timers.value.find((x) => x.label === 'Hops').left).toBeGreaterThan(80_000)
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    w.unmount()
  })

  it('searches every preset and recent timer', async () => {
    const q = useQuickTools()
    for (const r of [...q.recent.value]) q.forgetRecent(r.label, r.seconds)
    q.startTimer({ id: 'c-z', label: 'Hop run', seconds: 600 })
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    const w = mountPanel()
    q.show('timers')
    await vi.waitFor(() => expect(w.find('.qtt input[type=search]').exists()).toBe(true))
    await w.find('.qtt input[type=search]').setValue('antifire')
    let names = w.findAll('.qtt .qt-presets li b').map((b) => b.text())
    expect(names).toContain('Antifire potion')
    expect(names).toContain('Extended super antifire')
    expect(names).not.toContain('Herb patch')
    // Words in any order, and recent timers are found too
    await w.find('.qtt input[type=search]').setValue('run hop')
    names = w.findAll('.qtt .qt-presets li b').map((b) => b.text())
    expect(names).toEqual(['Hop run'])
    await w.find('.qtt input[type=search]').setValue('zzzz')
    expect(w.text()).toContain('No timer matches that')
    await w.find('.qtt input[type=search]').setValue('')
    expect(w.findAll('.qtt .qt-sec-head h3').map((h) => h.text())).toEqual(['Running', 'Recent', 'Presets'])
    w.unmount()
  })

  it('shows the time left on the soonest timer in the Timers icon', async () => {
    const q = useQuickTools()
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    q.startTimer({ id: 'a', label: 'Far', seconds: 7200 })
    q.startTimer({ id: 'b', label: 'Near', seconds: 330 })
    const w = mountPanel()
    q.show('timers')
    await flushPromises()
    const time = w.find('.qt-tab-time')
    expect(time.exists()).toBe(true)
    expect(time.text()).toMatch(/^(5|6)m$/)
    expect(time.attributes('title')).toContain('Near')
    q.removeTimer('b')
    await flushPromises()
    expect(w.find('.qt-tab-time').text()).toMatch(/^2h 0m$|^1h 59m$/)
    q.removeTimer('a')
    await flushPromises()
    expect(w.find('.qt-tab-time').exists()).toBe(false)
    w.unmount()
  })

  describe('the one-time note about the tools', () => {
    const KEY = 'tickgains-congrats-dismissed'
    afterEach(() => vi.useRealTimers())

    it('shows once to a visitor, is remembered, and never shows again', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
      const w = mountPanel()
      expect(w.find('.qt-announce').exists()).toBe(false)
      vi.advanceTimersByTime(3600)
      await flushPromises()
      expect(w.find('.qt-announce').exists()).toBe(true)
      expect(w.find('.qt-announce').text()).toContain('Quick tools')
      expect(JSON.parse(localStorage.getItem(KEY))).toContain('announce-quick-tools')
      w.unmount()
      // Another visit in the same browser
      const again = mountPanel()
      vi.advanceTimersByTime(5000)
      await flushPromises()
      expect(again.find('.qt-announce').exists()).toBe(false)
      again.unmount()
    })

    it('does not show to an account that has already seen it (the mark arrives with its synced data)', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
      localStorage.setItem(KEY, JSON.stringify(['something-else', 'announce-quick-tools']))
      const w = mountPanel()
      vi.advanceTimersByTime(5000)
      await flushPromises()
      expect(w.find('.qt-announce').exists()).toBe(false)
      expect(JSON.parse(localStorage.getItem(KEY))).toEqual(['something-else', 'announce-quick-tools'])
      w.unmount()
    })

    it('stops for everyone five days after launch', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-12-04T00:00:01Z'))
      const w = mountPanel()
      vi.advanceTimersByTime(5000)
      await flushPromises()
      expect(w.find('.qt-announce').exists()).toBe(false)
      w.unmount()
    })

    it('goes away when the tools are tried or dismissed', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
      const w = mountPanel()
      vi.advanceTimersByTime(3600)
      await flushPromises()
      await w.find('.qt-announce .btn-primary').trigger('click')
      expect(w.find('.qt-announce').exists()).toBe(false)
      expect(w.find('.qt-panel').exists()).toBe(true)
      w.unmount()
    })
  })

  it('minimizes when a link in a tool goes to another page, but not for a link that opens a new tab', async () => {
    const q = useQuickTools()
    for (const x of [...q.pins.value]) q.removePin(x.path)
    q.addPin('/planner', 'Planner')
    const stub = { props: ['to'], template: '<a :href="typeof to === \'string\' ? to : \'/x\'"><slot /></a>' }
    const w = mount(QuickTools, { attachTo: document.body, global: { stubs: { RouterLink: stub } } })
    q.show('pinned')
    await vi.waitFor(() => expect(w.find('.qt-pins a').exists()).toBe(true))
    await w.find('.qt-pins a').trigger('click')
    expect(w.find('.qt-panel').exists()).toBe(false)
    q.show('quests')
    await vi.waitFor(() => expect(w.find('.qtq input').exists()).toBe(true))
    const ext = document.createElement('a')
    ext.href = 'https://oldschool.runescape.wiki/'
    ext.target = '_blank'
    w.find('.qt-panel').element.appendChild(ext)
    ext.click()
    await flushPromises()
    expect(w.find('.qt-panel').exists()).toBe(true)
    q.removePin('/planner')
    w.unmount()
  })

  it('lists every running timer, soonest first, with the time left, when the clock is hovered', async () => {
    vi.useFakeTimers()
    try {
      const q = useQuickTools()
      for (const x of [...q.timers.value]) q.removeTimer(x.id)
      q.startTimer({ id: 'a', label: 'Magic trees', seconds: 8 * 3600 })
      q.startTimer({ id: 'b', label: 'Herb patch', seconds: 80 * 60 })
      q.startTimer({ id: 'c', label: 'Bird houses', seconds: 50 * 60 })
      const w = mountPanel()
      await flushPromises()
      // After the chip has had its ten seconds, the clock sits on the button
      vi.advanceTimersByTime(11_000)
      await flushPromises()
      const tip = w.find('.qt-fab-timer .qt-timer-tip')
      expect(tip.exists()).toBe(true)
      const rows = tip.findAll('.qt-timer-tip-row').map((r) => r.text())
      expect(rows).toHaveLength(3)
      expect(rows[0]).toContain('Bird houses')
      expect(rows[0]).toMatch(/(49|50) min/)
      expect(rows[1]).toContain('Herb patch')
      expect(rows[1]).toMatch(/1 h (19|20) min/)
      expect(rows[2]).toContain('Magic trees')
      expect(rows[2]).toMatch(/(7|8) h/)
      for (const x of [...q.timers.value]) q.removeTimer(x.id)
      w.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
