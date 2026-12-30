import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PlannerPaceChart from '@/components/planner/PlannerPaceChart.vue'

// The pace chart of a plan that is finished: the line runs to the day the last goal was reached and the marker says Finished instead of Today.
const series = (extra = {}) => ({
  baseline: new Date('2027-01-01T00:00:00Z'),
  totalXp: 1_000_000,
  nowDay: 6,
  plannedDays: 8,
  endDay: 8,
  planned: [{ day: 0, xp: 0 }, { day: 8, xp: 1_000_000 }],
  marks: [{ skill: 'Mining', targetLevel: 70, day: 8, xp: 1_000_000 }],
  actual: [{ day: 0, xp: 0 }, { day: 3, xp: 400_000 }, { day: 6, xp: 1_000_000 }],
  projected: null,
  projectedDay: null,
  ...extra,
})

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 600 })
})
afterEach(() => vi.restoreAllMocks())

describe('pace chart for a finished plan', () => {
  it('marks the day it finished and calls the line what you did', async () => {
    const w = mount(PlannerPaceChart, { props: { series: series({ completed: true }), goals: [] } })
    await flushPromises()
    expect(w.find('.pc-today-label').text()).toBe('Finished')
    expect(w.find('.pc-legend').text()).toContain('What you did')
    expect(w.find('.pc-svg').attributes('aria-label')).toContain('Plan finished')
  })

  it('draws the axis in the skill\'s own XP, from where it started, and says what was gained', async () => {
    const w = mount(PlannerPaceChart, { props: { series: series({ completed: true, startXp: 7_290_000 }), goals: [{ skill: 'Agility', from: 99, to: 99, done: true }] } })
    await flushPromises()
    const range = w.find('.pc-range').text()
    expect(range).toContain('Agility XP')
    expect(range).toContain('7.29M')
    expect(range).toContain('8.29M')
    expect(range).toContain('+1M gained')
    expect(w.find('.pc-grid').text()).toContain('7.29M')
  })

  it('still says Today for a plan in progress', async () => {
    const w = mount(PlannerPaceChart, { props: { series: series({ completed: false }), goals: [] } })
    await flushPromises()
    expect(w.find('.pc-today-label').text()).toBe('Today')
    expect(w.find('.pc-legend').text()).toContain('Your progress')
  })
})
