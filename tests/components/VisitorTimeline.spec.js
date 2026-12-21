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
const rows = (w) => w.findAll('.vz-steps li.vz-step').map((li) => li.text())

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

  it('is one timeline across visits and days, with a note where a day changes and where a visit began', () => {
    const next = (d, m) => `2026-12-${d}T14:${m}:00.000Z`
    const view = (d, m, path) => ({ at: next(d, m), name: 'spa_page_view', props: { page_path: path, landing: true, source: 'discord' } })
    const two = [
      { start: next('20', '10'), end: next('20', '12'), events: [view('20', '12', '/clans'), view('20', '10', '/')] },
      { start: next('19', '10'), end: next('19', '11'), events: [view('19', '11', '/planner'), view('19', '10', '/quests')] },
    ]
    const w = mount(VisitorTimeline, { props: { sessions: two } })
    expect(rows(w)).toHaveLength(4)
    expect(w.findAll('.vz-steps li.vz-day')).toHaveLength(2)
    const notes = w.findAll('.vz-steps li.vz-visit').map((n) => n.text())
    expect(notes).toHaveLength(2)
    expect(notes[0]).toContain('2 steps')
    expect(notes[0]).toContain('from Discord')
    // Nothing folds away, so there is nothing to open.
    expect(w.find('[aria-expanded]').exists()).toBe(false)
    // Newest first: the day note comes before the steps of that day.
    const order = w.findAll('.vz-steps li').map((li) => li.classes().find((c) => ['vz-day', 'vz-visit', 'vz-step'].includes(c)))
    expect(order).toEqual(['vz-day', 'vz-visit', 'vz-step', 'vz-step', 'vz-day', 'vz-visit', 'vz-step', 'vz-step'])
  })

  it('shows each step\'s time as hours and minutes only', () => {
    const w = mount(VisitorTimeline, { props: { sessions } })
    const times = w.findAll('.vz-steps li.vz-step time').map((t) => t.text())
    expect(times).toHaveLength(3)
    for (const t of times) expect(t).toMatch(/^\d{1,2}:\d{2}\s?[AP]M$/i)
  })

  it('shows the latest steps first and offers the earlier ones', async () => {
    const many = Array.from({ length: 160 }, (_, i) => ({ at: `2026-12-20T14:${String(59 - (i % 60)).padStart(2, '0')}:00.000Z`, name: 'planner_new_plan', props: { n: i } }))
    const w = mount(VisitorTimeline, { props: { sessions: [{ start: many[159].at, end: many[0].at, events: many }] } })
    expect(rows(w)).toHaveLength(150)
    await w.find('.vz-more').trigger('click')
    expect(rows(w)).toHaveLength(160)
    expect(w.find('.vz-more').exists()).toBe(false)
  })

  it('keeps a hidden kind of event that is being searched for', () => {
    const w = mount(VisitorTimeline, { props: { sessions, words: ['feedback'] } })
    expect(rows(w).join(' ')).toContain('Feedback nudge shown')
  })
})
