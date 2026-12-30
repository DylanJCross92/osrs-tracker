import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PlannerProgress from '@/components/planner/PlannerProgress.vue'

const progress = { per: [{ skill: 'Mining', hours: 10, pct: 0, done: false, targetLevel: 85, liveLevel: 78, gained: 0, remaining: 1000, hoursLeft: 10 }], complete: false, timePct: 0, completedGoals: 0, goalCount: 1, gainedXp: 0, remainingXp: 1000, hitpointsGained: 0, hitpointsLeft: 0 }
const mountIt = (start, extra = {}) =>
  mount(PlannerProgress, {
    props: { progress, start, goalSkills: ['Mining'], canStart: true, baselineAt: '2026-12-20T12:00:00.000Z', ...extra },
    global: { stubs: { PlannerPaceChart: true, SharePaceModal: true } },
  })

describe('PlannerProgress start date', () => {
  it('lets a plan that has not started say it started earlier', async () => {
    const w = mountIt({ state: 'not-started', manual: false })
    expect(w.find('.pp-date').exists()).toBe(false)
    await w.findAll('button').find((b) => b.text() === 'Started earlier?').trigger('click')
    expect(w.find('.pp-date').exists()).toBe(true)
  })

  it('sends the chosen day, from the start of that day, as a past start', async () => {
    const w = mountIt({ state: 'active', manual: false, startedAt: '2026-12-20T12:00:00.000Z' })
    await w.findAll('button').find((b) => b.text() === 'Change start date').trigger('click')
    const input = w.find('.pp-date input[type="date"]')
    expect(input.element.value).toBe('2026-12-20')
    await input.setValue('2026-12-05')
    await w.find('.pp-date').trigger('submit')
    const [mode, at] = w.emitted('start')[0]
    expect(mode).toBe('date')
    expect(new Date(at).getTime()).toBe(new Date(2026, 11, 5, 0, 0, 0).getTime())
    expect(w.find('.pp-date').exists()).toBe(false)
  })

  it('does not send a day in the future', async () => {
    const w = mountIt({ state: 'active', manual: false, startedAt: '2026-12-20T12:00:00.000Z' })
    await w.findAll('button').find((b) => b.text() === 'Change start date').trigger('click')
    await w.find('.pp-date input[type="date"]').setValue('2999-01-01')
    await w.find('.pp-date').trigger('submit')
    expect(w.emitted('start')).toBeUndefined()
  })

  it('can go back to the date found from the XP, only when one was set by hand', async () => {
    const w = mountIt({ state: 'active', manual: true, startedAt: '2026-12-10T00:00:00.000Z' })
    await w.findAll('button').find((b) => b.text() === 'Change start date').trigger('click')
    await w.findAll('button').find((b) => b.text() === 'Use the date it was found').trigger('click')
    expect(w.emitted('start')[0]).toEqual(['auto'])
    const auto = mountIt({ state: 'active', manual: false, startedAt: '2026-12-10T00:00:00.000Z' })
    await auto.findAll('button').find((b) => b.text() === 'Change start date').trigger('click')
    expect(auto.findAll('button').some((b) => b.text() === 'Use the date it was found')).toBe(false)
  })

  it('has no start date control on a public plan page', () => {
    const w = mountIt({ state: 'active', manual: false, startedAt: '2026-12-20T12:00:00.000Z' }, { readonly: true, canStart: false })
    expect(w.text()).not.toContain('Change start date')
  })
})
