import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import GoalPathModal from '@/components/profile/GoalPathModal.vue'
import { xpAtLevel } from '@/utils/xpLevels'

vi.mock('@/composables/useLivePrices', () => ({ useLivePrices: () => {} }))

const goal = { skill: 'Mining', title: 'Mining 99', current: 'Level 88', date: 'Jan 3, 2027', path: { skill: 'Mining', currentXp: xpAtLevel(88), targetXp: xpAtLevel(99) } }
const open = (props = {}) => mount(GoalPathModal, { props: { goal, displayName: 'Zezima', ...props }, global: { stubs: { RouterLink: RouterLinkStub } } })

describe('the goal overview window', () => {
  it('shows what to train from here, without directions to the spot', () => {
    const w = open()
    expect(w.text()).toContain('Mining 99')
    expect(w.text()).toContain('by Jan 3, 2027')
    expect(w.findAll('.gpm-route > li').length).toBeGreaterThan(0)
    expect(w.find('.gpm-route b').text()).not.toBe('')
    expect(w.find('.gpm-route li.is-now em').text()).toBe('Now')
    expect(w.find('.gpm-route a').exists()).toBe(false)
  })

  it('shows the methods the plan had lower down, marked as done, and one step for the method still going', () => {
    const saved = { skill: 'Mining', currentXp: xpAtLevel(10), targetXp: xpAtLevel(99), methodId: 'global', customXpPerHour: 0, quests: [] }
    const path = { ...goal.path, startXp: xpAtLevel(10), saved, plan: { globalStrategy: 'auto-fast', gpValue: 2_000_000, goals: [saved] }, planId: 'a', shared: true, next: [] }
    const w = open({ goal: { ...goal, path } })
    const rows = w.findAll('.gpm-route > li')
    expect(rows.length).toBeGreaterThan(1)
    expect(rows[0].classes()).toContain('is-done')
    expect(rows[0].text()).toContain('10 →')
    expect(w.findAll('.gpm-route li.is-now')).toHaveLength(1)
    const names = rows.map((r) => r.find('b').text())
    expect(names.at(-1)).not.toBe(names.at(-2))
  })

  it('lists when each level was reached, ending with the goal still ahead', () => {
    const history = [80, 85, 88].map((level, i) => ({ capturedAt: `2026-12-0${i + 2}T12:00:00Z`, skills: { Mining: { xp: xpAtLevel(level) } } }))
    const w = open({ goal: { ...goal, path: { ...goal.path, startXp: xpAtLevel(10) } }, history })
    const rows = w.findAll('.gpm-miles li').map((li) => li.text().replace(/\s+/g, ' '))
    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('Level 85')
    expect(rows[0]).toContain('Dec 3, 2026')
    expect(rows.at(-1)).toContain('expected Jan 3, 2027')
  })

  it('lets anyone but the owner take the goal for their own', () => {
    const to = open().findComponent(RouterLinkStub).props('to')
    expect(to).toMatchObject({ name: 'plannerNew', query: { by: 'Zezima' } })
    expect(to.query.copy).toContain(`Mining~0~${xpAtLevel(99)}`)
    expect(open({ isOwner: true }).text()).not.toContain('Use this goal')
  })

  it('closes, and leads on to all the goals', async () => {
    const w = open()
    await w.find('button[aria-label="Close"]').trigger('click')
    await w.find('.gpm-actions button').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
    expect(w.emitted('goals')).toHaveLength(1)
  })
})
