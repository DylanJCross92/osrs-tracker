import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import VisitorTimeline from '@/components/admin/stats/VisitorTimeline.vue'

const at = (s) => `2026-12-20T14:${s}:00.000Z`
const events = [
  { at: at('30'), name: 'planner_plan_saved', props: { goals: 9 } },
  { at: at('29'), name: 'planner_plan_saved', props: { goals: 9 } },
  { at: at('28'), name: 'feedback_nudge_shown', props: { page: 'players' } },
  { at: at('27'), name: 'nav_open', props: { menu: 'plan' } },
  { at: at('26'), name: 'nav_pick', props: { menu: 'plan', label: 'Account Planner' } },
  { at: at('25'), name: 'spa_page_view', props: { page_path: '/planner' } },
]
const sessions = [{ start: at('25'), end: at('30'), events }]
const rows = (w) => w.findAll('.vz-steps li').map((li) => li.text())

describe('Visitor timeline', () => {
  it('shows what the person did, and folds a repeat into one step', () => {
    const w = mount(VisitorTimeline, { props: { sessions } })
    const shown = rows(w)
    expect(shown).toHaveLength(3)
    expect(shown[0]).toContain('Saved a plan')
    expect(shown[0]).toContain('\u00d72')
    expect(shown.join(' ')).not.toContain('Feedback nudge')
    expect(shown.join(' ')).not.toContain('Nav open')
    expect(w.text()).toContain('3 steps')
  })

  it('shows the site\'s own events on request, and says how many are hidden', async () => {
    const w = mount(VisitorTimeline, { props: { sessions } })
    expect(w.find('.vz-hide').text()).toContain('2 hidden')
    await w.find('.vz-hide input').setValue(true)
    expect(rows(w)).toHaveLength(5)
    expect(w.findAll('.vz-steps li.is-bg')).toHaveLength(2)
  })

  it('keeps a hidden kind of event that is being searched for', () => {
    const w = mount(VisitorTimeline, { props: { sessions, words: ['feedback'] } })
    expect(rows(w).join(' ')).toContain('Feedback nudge shown')
  })
})
