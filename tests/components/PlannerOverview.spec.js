// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('@/composables/useProfilePlan', () => ({ useProfilePlansFor: () => ({ isOn: () => false, available: () => false, toggle: vi.fn(), busy: ref(false) }) }))

vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player: ref({ id: 7, username: 'tester' }) }) }))
const loggedIn = ref(false)
const selectedProfile = ref(null)
const setItemGoals = vi.fn(async () => ({}))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn, selectedProfile }) }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 381 }] })) } }))
vi.mock('@/api/ge', () => ({ geApi: { prices: vi.fn(async () => ({ prices: { 'bandos chestplate': [18000000, 17000000, 'bandos-chestplate', null] } })) } }))
vi.mock('@/api/goals', () => ({ goalsApi: { setItemGoals: (...a) => setItemGoals(...a) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import PlannerOverview from '@/components/planner/PlannerOverview.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'

const plan = (n) => ({ id: `p${n}`, name: `Plan ${n}`, player: { rsn: 'tester' }, goals: [{ skill: 'Mining', targetXp: 1000 }], hoursPerDay: 2, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' })
const plans = [1, 2, 3].map(plan)
const summaries = Object.fromEntries(plans.map((p) => [p.id, { totalHours: 10, days: 5, netGp: -1000 }]))
// Plan 1 is under way, plan 2 is not tracked and plan 3 is finished.
const progress = {
  p1: { pct: 0.5, done: 0, total: 1, start: 'started', hoursLeft: 4, daysLeft: 2, badge: { kind: 'on', text: 'On schedule' } },
  p3: { pct: 1, done: 1, total: 1, start: 'started', hoursLeft: 0, daysLeft: 0, completedAt: '2026-12-02T12:00:00Z' },
}
const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, GuideWho: true }
const headings = (w) => w.findAll('.mp-main .sec-title').map((h) => h.text())
const mountIt = async (props = {}) => {
  const w = mount(PlannerOverview, { props: { plans, summaries, progress, ...props }, global: { stubs } })
  await flushPromises()
  return w
}

describe('My plan', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    loggedIn.value = false
    selectedProfile.value = null
    setItemGoals.mockClear()
  })

  it('shows an item goal on your profile unless you hide it from its card', async () => {
    useItemGoals().add('bandos-chestplate', 0, 'test')
    loggedIn.value = true
    selectedProfile.value = { username: 'tester' }
    const w = await mountIt()
    expect(setItemGoals).toHaveBeenCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'bandos-chestplate' })] })
    const card = () => w.find('#item-bandos-chestplate')
    const option = () => card().findAll('.po-item').find((b) => b.text().includes('profile'))
    await card().find('.po-dots').trigger('click')
    expect(option().text()).toBe('Hide from profile')
    await option().trigger('click')
    await flushPromises()
    expect(setItemGoals.mock.lastCall[1].goals[0].hidden).toBe(true)
    expect(card().text()).toContain('Hidden')
    await card().find('.po-dots').trigger('click')
    expect(option().text()).toBe('Show on profile')
    expect(w.text()).not.toContain('Show my item goals')
  })

  it('mixes item goals in with the plans, and moves a got one to completed', async () => {
    useItemGoals().add('bandos-chestplate', 0, 'test')
    const w = await mountIt()
    expect(headings(w)[0]).toBe('Active Plans (2)')
    const card = () => w.find('#item-bandos-chestplate')
    expect(card().classes()).toContain('is-item')
    expect(card().text()).toContain('Item goal')
    expect(card().text()).toContain('63%')
    expect(card().text()).toContain('381 kills')
    expect(card().text()).toContain('17.5M gp')
    expect(card().find('#items').exists()).toBe(true)
    // the card opens the goal's own page
    expect(card().find('a.mc-open').text()).toBe('Bandos chestplate')
    await card().find('.mc-got').trigger('click')
    expect(headings(w)).toEqual(['Active Plans (1)', 'Upcoming Plans (1)', 'Completed Plans (2)'])
    expect(card().classes()).toContain('is-done')
    // and back again from its menu
    await card().find('.po-dots').trigger('click')
    await card().find('.po-item').trigger('click')
    expect(headings(w)[0]).toBe('Active Plans (2)')
    await card().find('.po-dots').trigger('click')
    await card().find('.po-item-danger').trigger('click')
    expect(w.find('.mc.is-item').exists()).toBe(false)
  })

  it('splits plans into active, upcoming and completed', async () => {
    const w = await mountIt()
    expect(headings(w)).toEqual(['Active Plans (1)', 'Upcoming Plans (1)', 'Completed Plans (1)'])
    const cards = w.findAll('.mc')
    expect(cards.map((c) => c.find('.mc-open').text())).toEqual(['Plan 1', 'Plan 2', 'Plan 3'])
    // under way: what is left
    expect(cards[0].find('.mc-figs').text()).toContain('left')
    expect(cards[0].find('.mc-ring').text()).toBe('50%')
    expect(cards[0].text()).toContain('On schedule')
    expect(cards[1].text()).toContain('This player is not tracked yet')
    expect(cards[2].classes()).toContain('is-done')
    expect(cards[2].text()).toContain('Completed')
  })

  it('counts a paused plan as active and one not started as upcoming', async () => {
    const w = await mountIt({
      progress: {
        p1: { pct: 0.2, done: 0, total: 1, start: 'paused', hoursLeft: 4, daysLeft: 2, badge: { kind: 'idle', text: 'Paused' } },
        p2: { pct: 0, done: 0, total: 1, start: 'not-started', hoursLeft: 10, daysLeft: 5, badge: { kind: 'idle', text: 'Not started' } },
        p3: { pct: 0, done: 0, total: 1, start: 'not-started', hoursLeft: 10, daysLeft: 5, badge: { kind: 'idle', text: 'Not started' } },
      },
    })
    expect(headings(w)).toEqual(['Active Plans (1)', 'Upcoming Plans (2)'])
    expect(w.findAll('.mc')[0].text()).toContain('Paused')
    expect(w.text()).not.toContain('Not started')
  })

  it('keeps plans with the active ones while their players are still being looked up', async () => {
    const w = await mountIt({ progress: {}, progressLoading: true })
    expect(headings(w)).toEqual(['Active Plans (3)'])
  })

  it('asks before deleting a plan', async () => {
    const w = await mountIt()
    await w.find('.po-dots').trigger('click')
    await w.find('.po-item-danger').trigger('click')
    document.body.querySelector('.po-delete').click()
    expect(w.emitted('delete')).toEqual([['p1']])
    w.unmount()
  })

  it('lists plans from the furthest along to the least, with unknown progress last', async () => {
    const at = (pct) => ({ pct, done: 0, total: 1, start: 'started', hoursLeft: 4, daysLeft: 2 })
    const many = [1, 2, 3, 4].map(plan)
    const sums = Object.fromEntries(many.map((p) => [p.id, { totalHours: 10, days: 5, netGp: 0 }]))
    const w = await mountIt({ plans: many, summaries: sums, progress: { p1: at(0), p2: at(0.18), p4: at(0.31) }, progressLoading: true })
    expect(headings(w)[0]).toBe('Active Plans (4)')
    expect(w.find('.mp-grid').findAll('h3').map((h) => h.text())).toEqual(['Plan 4', 'Plan 2', 'Plan 1', 'Plan 3'])
  })

})
