// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import PlansPlayerFilter from '@/components/planner/PlansPlayerFilter.vue'

const players = [{ key: 'sedz', name: 'sedz', count: 1 }, { key: 'khint', name: 'khint', count: 2 }]
const mountIt = () => mount(PlansPlayerFilter, { props: { players, viewer: 'sedz' }, attachTo: document.body })

describe('PlansPlayerFilter', () => {
  it('is not shown for plans of one player', () => {
    expect(mount(PlansPlayerFilter, { props: { players: [players[0]], viewer: 'sedz' } }).find('button').exists()).toBe(false)
  })

  it("starts on the viewer's own plans and opens a list of the players with their counts and all players", async () => {
    const w = mountIt()
    expect(w.find('.ssel-btn').text()).toContain('sedz')
    await w.find('.ssel-btn').trigger('click')
    expect(w.findAll('[role="option"]').map((o) => o.text().replace(/[✓\s]+/g, ''))).toEqual(['sedz1', 'khint2', 'Allplayers3'])
    expect(w.find('[aria-selected="true"]').text()).toContain('sedz')
    w.unmount()
  })

  it("picking another player or all emits it, and picking the viewer's own emits the default", async () => {
    const w = mountIt()
    const pick = async (i) => {
      await w.find('.ssel-btn').trigger('click')
      await w.findAll('[role="option"]')[i].trigger('click')
    }
    await pick(1)
    await pick(2)
    await pick(0)
    expect(w.emitted('update:modelValue').map((e) => e[0])).toEqual(['khint', '*'])
    w.unmount()
  })

  it('reads All players when no player is selected, since every plan is listed', () => {
    const w = mount(PlansPlayerFilter, { props: { players, viewer: '' } })
    expect(w.find('.ssel-btn').text()).toContain('All players')
  })

  it('closes on Escape', async () => {
    const w = mountIt()
    await w.find('.ssel-btn').trigger('click')
    expect(w.find('[role="listbox"]').exists()).toBe(true)
    await w.find('.ssel').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="listbox"]').exists()).toBe(false)
    w.unmount()
  })
})
