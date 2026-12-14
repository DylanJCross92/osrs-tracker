import { describe, expect, it } from 'vitest'
import { buildAnalysis, trainingBreakdown, withFirst } from '../../server/src/utils/funnels.js'

const at = (name, t, props) => ({ name, at: t, path: null, ...(props ? { props } : {}) })
const person = (key, events, extra = {}) => ({ key, kind: 'visitor', label: key, events, signedUpAt: null, confirmedAt: null, claimedAt: null, lastSeenAt: null, ...extra })

const people = withFirst([
  person('a', [at('guide_view', 10, { template: 'method', source: 'chatgpt', device: 'phone', method_id: 'strength-crabs' }), at('guide_account_loaded', 11), at('guide_planner_open', 12), at('planner_plan_saved', 13)], { signedUpAt: 14 }),
  person('b', [at('planner_plan_saved', 1), at('guide_view', 10, { template: 'calculator', source: 'google', device: 'desktop', skill: 'Attack' }), at('guide_calc_used', 11)]),
  person('c', [at('spa_page_view', 5)]),
])

describe('the training pages funnel', () => {
  it('only holds the people who saw a training page', () => {
    const funnel = buildAnalysis(people).funnels.find((f) => f.key === 'training')
    expect(funnel.steps.map((s) => s.value)).toEqual([2, 2, 1, 1])
  })

  it('splits by page, source and device, counting only what came after the first page seen', () => {
    const b = trainingBreakdown(people)
    expect(b.people).toBe(2)
    expect(b.source).toContainEqual({ label: 'chatgpt', people: 1, used: 1, account: 1, planner: 1, saved: 1, signedUp: 1 })
    expect(b.source).toContainEqual({ label: 'google', people: 1, used: 1, account: 0, planner: 0, saved: 0, signedUp: 0 })
    expect(b.template.map((r) => r.label).sort()).toEqual(['One method', 'Skill calculator'])
    expect(b.device.map((r) => r.label).sort()).toEqual(['Computer', 'Phone'])
    expect(b.page.map((r) => r.label).sort()).toEqual(['Attack (skill calculator)', 'strength-crabs'])
  })
})
