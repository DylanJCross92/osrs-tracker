import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MethodPicker from '@/components/planner/MethodPicker.vue'
import { methodsForSkill } from '@/data/trainingMethods'

const methods = methodsForSkill('Woodcutting').slice(0, 4)
const mountPicker = (props = {}) => mount(MethodPicker, { props: { modelValue: '', methods, inline: true, allowCustom: false, ...props } })

describe('the method picker time column', () => {
  it('has no Time column unless it is given a way to work the time out', () => {
    const w = mountPicker()
    expect(w.find('.mpick-time').exists()).toBe(false)
    expect(w.find('.mpick-sortbar').text()).not.toContain('Time')
  })

  it('shows the hours to the goal for each method, and a dash where there is no figure', () => {
    const hours = new Map([[methods[0].id, 12.5], [methods[1].id, 40]])
    const w = mountPicker({ hoursFor: (m) => hours.get(m.id) ?? null })
    expect(w.find('.mpick-sortbar').text()).toContain('Time')
    const cells = w.findAll('.mpick-time')
    expect(cells).toHaveLength(methods.length)
    expect(cells.filter((c) => c.text().endsWith('-'))).toHaveLength(methods.length - 2)
  })

  it('marks the quickest method and sorts by time', async () => {
    const hours = new Map(methods.map((m, i) => [m.id, 100 - i * 10]))
    const w = mountPicker({ hoursFor: (m) => hours.get(m.id) })
    expect(w.findAll('.mpick-time.is-best')).toHaveLength(1)
    const quickest = methods[methods.length - 1]
    await w.findAll('.mpick-sortbar button').find((b) => b.text().startsWith('Time')).trigger('click')
    expect(w.findAll('.mpick-row')[0].text()).toContain(quickest.name)
    expect(w.findAll('.mpick-row')[0].find('.mpick-time').classes()).toContain('is-best')
  })
})
