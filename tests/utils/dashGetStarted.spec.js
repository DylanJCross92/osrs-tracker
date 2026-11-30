import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const user = ref({ email: 'a@b.c', emailVerified: true, settings: {} })
const saveSettings = vi.hoisted(() => vi.fn())
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user }) }))
vi.mock('@/api/auth', () => ({ authApi: { saveSettings } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import DashGetStarted from '@/components/dashboard/DashGetStarted.vue'

const RouterLink = { props: ['to'], template: '<a><slot /></a>' }
const recap = { totalLevel: 1500, totalXp: 98_000_000, combat: 120, top: { skill: 'Hitpoints', level: 99, xp: 1 }, maxed: 3, weekXp: 0, hasWeek: false, bestDay: null }
const mountCard = (props = {}) => mount(DashGetStarted, { props: { username: 'yza', displayName: 'yza', recap, hasGoal: false, ...props }, global: { stubs: { RouterLink } } })

beforeEach(() => {
  localStorage.clear()
  saveSettings.mockReset().mockResolvedValue({})
  user.value = { email: 'a@b.c', emailVerified: true, settings: {} }
})

describe('the first-minute card after a claim', () => {
  it('shows the first recap and three things to do', () => {
    const w = mountCard()
    expect(w.text()).toContain('Your first recap')
    expect(w.text()).toContain('1,500')
    expect(w.findAll('.gs-steps li')).toHaveLength(3)
    expect(w.find('.gs-progress').text()).toContain('0 of 3')
    expect(w.text()).toContain('Play a session')
  })

  it('sends "Set a goal" to the planner', () => {
    const w = mountCard()
    const link = w.findAll('.gs-steps li')[0].findComponent(RouterLink)
    expect(link.props('to')).toEqual({ name: 'plannerNew' })
  })

  it('ticks the goal when the profile has one', () => {
    const w = mountCard({ hasGoal: true })
    expect(w.findAll('.gs-steps li')[0].classes()).toContain('done')
    expect(w.find('.gs-progress').text()).toContain('1 of 3')
  })

  it('turns on email alerts in one tap, and saves the setting', async () => {
    const w = mountCard()
    await w.findAll('.gs-steps li')[1].find('button.btn').trigger('click')
    await flushPromises()
    expect(saveSettings).toHaveBeenCalledWith({ emailAlerts: true })
    expect(user.value.settings.emailAlerts).toBe(true)
    expect(w.findAll('.gs-steps li')[1].classes()).toContain('done')
  })

  it('asks for a confirmed email first', () => {
    user.value = { email: 'a@b.c', emailVerified: false, settings: {} }
    const w = mountCard()
    const btn = w.findAll('.gs-steps li')[1].find('button.btn')
    expect(btn.attributes('disabled')).toBeDefined()
    expect(w.findAll('.gs-steps li')[1].text()).toContain('Confirm your email')
  })

  it('ticks Discord when the link is followed, and remembers it', async () => {
    const w = mountCard()
    await w.findAll('.gs-steps li')[2].find('a.btn').trigger('click')
    expect(w.findAll('.gs-steps li')[2].classes()).toContain('done')
    expect(JSON.parse(localStorage.getItem('tickgains-congrats-dismissed'))).toContain('onboard-discord')
  })

  it('stays for this visit when all three are done and is gone the next time', async () => {
    user.value = { email: 'a@b.c', emailVerified: true, settings: { emailAlerts: true } }
    const w = mountCard({ hasGoal: true })
    await w.findAll('.gs-steps li')[2].find('a.btn').trigger('click')
    expect(w.find('.gs').exists()).toBe(true)
    expect(w.text()).toContain('3 of 3')
    expect(JSON.parse(localStorage.getItem('tickgains-congrats-dismissed'))).toContain('onboard-claimed')
    expect(mountCard({ hasGoal: true }).find('.gs').exists()).toBe(false)
  })

  it('can be hidden, and stays hidden', async () => {
    const w = mountCard()
    await w.find('.gs-x').trigger('click')
    expect(w.find('.gs').exists()).toBe(false)
    expect(mountCard().find('.gs').exists()).toBe(false)
  })
})
