import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import DashWeekEmpty from '@/components/dashboard/DashWeekEmpty.vue'

const RouterLink = { props: ['to'], template: '<a><slot /></a>' }
const mountIt = (props = {}) => mount(DashWeekEmpty, { props, global: { stubs: { RouterLink } } })

describe('the dashboard week before there is one', () => {
  it('shows the seven days waiting for XP, with today lit, and says what to do', () => {
    const w = mountIt()
    expect(w.findAll('.ov-bar')).toHaveLength(7)
    expect(w.findAll('.ov-bar.is-today')).toHaveLength(1)
    expect(w.find('.ov-bar.is-today').text()).toContain('Today')
    expect(w.text()).toContain('Nothing tracked this week yet')
    expect(w.find('.sec-title').text()).toBe('This week')
  })

  it('pulls the latest stats when asked, and shows it is working', async () => {
    const w = mountIt()
    await w.find('.btn-primary').trigger('click')
    expect(w.emitted('refresh')).toHaveLength(1)
    const busy = mountIt({ refreshing: true })
    expect(busy.find('.btn-primary').attributes('disabled')).toBeDefined()
    expect(busy.find('.btn-primary').text()).toContain('Syncing')
  })

  it('points at the planner for the next goal', () => {
    const link = mountIt().findComponent(RouterLink)
    expect(link.props('to')).toEqual({ name: 'plannerNew' })
  })
})
