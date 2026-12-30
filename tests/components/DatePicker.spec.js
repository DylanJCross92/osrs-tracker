import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DatePicker from '@/components/DatePicker.vue'

const mountIt = (props = {}) => mount(DatePicker, { props: { modelValue: '2026-11-10', max: '2026-12-30', ...props }, attachTo: document.body, global: { stubs: { teleport: true } } })

describe('DatePicker', () => {
  it('shows the day and opens a calendar on that month', async () => {
    const w = mountIt()
    expect(w.find('.dp-field').text()).toContain('Nov 10, 2026')
    expect(w.find('.dp-panel').exists()).toBe(false)
    await w.find('.dp-field').trigger('click')
    expect(w.find('.dp-title').text()).toContain('November 2026')
    expect(w.find('.dp-days button.on').text()).toBe('10')
    w.unmount()
  })

  it('picks a day and closes', async () => {
    const w = mountIt()
    await w.find('.dp-field').trigger('click')
    await w.findAll('.dp-days button').find((b) => b.text() === '3').trigger('click')
    expect(w.emitted('update:modelValue')[0]).toEqual(['2026-11-03'])
    expect(w.find('.dp-panel').exists()).toBe(false)
    w.unmount()
  })

  it('moves by month with the arrows, and to any month and year from the title', async () => {
    const w = mountIt()
    await w.find('.dp-field').trigger('click')
    await w.findAll('.dp-nav')[0].trigger('click')
    expect(w.find('.dp-title').text()).toContain('October 2026')
    await w.find('.dp-title').trigger('click')
    expect(w.find('.dp-months').exists()).toBe(true)
    await w.findAll('.dp-nav')[0].trigger('click') // year back
    expect(w.find('.dp-title').text()).toContain('2025')
    await w.findAll('.dp-months button')[2].trigger('click') // March
    expect(w.find('.dp-title').text()).toContain('March 2025')
    await w.findAll('.dp-days button').find((b) => b.text() === '14').trigger('click')
    expect(w.emitted('update:modelValue')[0]).toEqual(['2025-03-14'])
    w.unmount()
  })

  it('does not allow days after the latest, and stops the next arrow there', async () => {
    const w = mountIt({ modelValue: '2026-12-10' })
    await w.find('.dp-field').trigger('click')
    expect(w.findAll('.dp-days button').find((b) => b.text() === '31').attributes('disabled')).toBeDefined()
    expect(w.findAll('.dp-days button').find((b) => b.text() === '30').attributes('disabled')).toBeUndefined()
    expect(w.findAll('.dp-nav')[1].attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('has shortcuts for days back, and clears when it can', async () => {
    const w = mountIt({ modelValue: '2026-11-10', max: '', shortcuts: [{ label: 'Today', daysAgo: 0 }], clearable: true })
    await w.find('.dp-field').trigger('click')
    await w.find('.dp-quick button').trigger('click')
    const today = new Date()
    const v = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    expect(w.emitted('update:modelValue')[0]).toEqual([v])
    await w.find('.dp-field').trigger('click')
    await w.find('.dp-clear').trigger('click')
    expect(w.emitted('update:modelValue')[1]).toEqual([''])
    w.unmount()
  })

  it('closes on Escape without passing it on', async () => {
    const w = mountIt()
    await w.find('.dp-field').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await w.vm.$nextTick()
    expect(w.find('.dp-panel').exists()).toBe(false)
    w.unmount()
  })
})
