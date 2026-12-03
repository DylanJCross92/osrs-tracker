import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CopyButton from '@/components/CopyButton.vue'

const make = (props) => mount(CopyButton, { props, slots: { default: 'Copy link' } })

describe('CopyButton', () => {
  afterEach(() => vi.useRealTimers())

  it('celebrates only after the action says it worked, then goes back', async () => {
    vi.useFakeTimers()
    const action = vi.fn().mockResolvedValue(true)
    const w = make({ action })
    expect(w.text()).toBe('Copy link')
    await w.trigger('click')
    // Called straight from the click, as the clipboard needs.
    expect(action).toHaveBeenCalledTimes(1)
    await flushPromises()
    expect(w.classes()).toContain('is-done')
    expect(w.find('.cb-done').text()).toBe('Copied!')
    vi.advanceTimersByTime(2000)
    await w.vm.$nextTick()
    expect(w.classes()).not.toContain('is-done')
    expect(w.text()).toBe('Copy link')
  })

  it('stays as it was when the copy is refused', async () => {
    const w = make({ action: vi.fn().mockResolvedValue(false) })
    await w.trigger('click')
    await flushPromises()
    expect(w.classes()).not.toContain('is-done')
    expect(w.find('.cb-done').exists()).toBe(false)
  })

  it('shows a busy label and takes no second press while a slow copy runs', async () => {
    let finish
    const action = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    const w = make({ action, busyLabel: 'Copying…', doneLabel: 'Saved!' })
    await w.trigger('click')
    expect(w.text()).toBe('Copying…')
    expect(w.attributes('disabled')).toBeDefined()
    await w.trigger('click')
    expect(action).toHaveBeenCalledTimes(1)
    finish(true)
    await flushPromises()
    expect(w.find('.cb-done').text()).toBe('Saved!')
    expect(w.attributes('disabled')).toBeUndefined()
  })
})
