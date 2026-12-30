import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PlannerPlanSettings from '@/components/planner/PlannerPlanSettings.vue'

const base = { name: 'Plan', strategy: 'auto-fast', strategies: [{ value: 'auto-fast', label: 'Fastest', hint: '' }], hoursPerDay: 2, goalSkills: ['Mining'] }
const mountIt = (props = {}) =>
  mount(PlannerPlanSettings, { props: { ...base, ...props }, global: { stubs: { teleport: true, AccountFields: true, OptionChips: true } } })

describe('plan settings: start date', () => {
  it('is only there for a saved plan', () => {
    expect(mountIt().find('.pset-start').exists()).toBe(false)
    expect(mountIt({ canStart: true }).find('.pset-start').exists()).toBe(true)
  })

  it('does not send a start day when it was left alone', async () => {
    const w = mountIt({ canStart: true, startedAt: '2026-12-20T12:00:00.000Z' })
    expect(w.find('.dp-field').text()).toContain('2026')
    await w.find('.save-plan-actions .btn-primary').trigger('click')
    expect(w.emitted('save')[0][0]).not.toHaveProperty('startDay')
  })

  it('sends a day in the past that was picked', async () => {
    const w = mountIt({ canStart: true, startedAt: '2026-12-20T12:00:00.000Z' })
    await w.find('.dp-field').trigger('click')
    await w.find('.dp-days button[aria-label*="Dec 5"]').trigger('click')
    await w.find('.save-plan-actions .btn-primary').trigger('click')
    expect(w.emitted('save')[0][0].startDay).toBe('2026-12-05')
  })

  it('does not allow a day in the future', () => {
    const w = mountIt({ canStart: true })
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    expect(next.getMonth()).toBeDefined()
    // tomorrow's button is disabled when it is in the month being shown
    return w.find('.dp-field').trigger('click').then(() => {
      const tomorrow = w.findAll('.dp-days button').find((b) => b.attributes('aria-label') === next.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))
      if (tomorrow) expect(tomorrow.attributes('disabled')).toBeDefined()
      const today = w.findAll('.dp-days button').find((b) => b.classes('today'))
      expect(today.attributes('disabled')).toBeUndefined()
    })
  })

  it('goes back to the date found from the XP, only when one was chosen', async () => {
    const w = mountIt({ canStart: true, startedAt: '2026-12-10T12:00:00.000Z', startManual: true })
    await w.find('.pset-start .btn-text').trigger('click')
    await w.find('.save-plan-actions .btn-primary').trigger('click')
    expect(w.emitted('save')[0][0].startDay).toBe('')
    const auto = mountIt({ canStart: true, startedAt: '2026-12-10T12:00:00.000Z', startManual: false })
    expect(auto.find('.pset-start .btn-text').exists()).toBe(false)
  })
})
