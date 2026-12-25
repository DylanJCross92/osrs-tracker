// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ClanCompetitionForm from '@/components/clans/ClanCompetitionForm.vue'
import { clansApi } from '@/api/clans'
import { playersApi } from '@/api/players'
import { WEEKLY_BOSSES } from '@/utils/competitionForm'

vi.mock('@/api/clans', () => ({ clansApi: { createCompetition: vi.fn() } }))
vi.mock('@/api/players', () => ({ playersApi: { activityBoards: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const BOARDS = {
  activities: [
    { name: 'Clue Scrolls (master)', players: 20 },
    { name: 'Zulrah', players: 90 },
    { name: 'Vorkath', players: 70 },
    { name: 'LMS - Rank', players: 5 },
    { name: 'League Points', players: 8 },
    { name: 'Collections Logged', players: 40 },
  ],
}

// The page picks the kind (Skill of the Week, Boss of the Week or custom) and hands it to the form.
async function open(kind = 'custom') {
  playersApi.activityBoards.mockResolvedValue(BOARDS)
  clansApi.createCompetition.mockResolvedValue({ id: 5 })
  const w = mount(ClanCompetitionForm, { props: { clan: { slug: 'c', name: 'C' }, kind }, attachTo: document.body })
  await flushPromises()
  return w
}

describe('starting a boss or clue competition', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists bosses first, and leaves out ranks and seasonal points', async () => {
    const w = await open()
    await w.findAll('.cmt-pill').find((b) => b.text() === 'Boss kills or clues').trigger('click')
    await flushPromises()
    await w.find('.cap-trigger').trigger('click')
    await flushPromises()
    const names = w.findAll('.cap-item b').map((b) => b.text())
    expect(names).toEqual(['Zulrah', 'Vorkath', 'Master clues', 'Collections Logged'])
    expect(names).not.toContain('LMS - Rank')
    expect(names).not.toContain('League Points')
    w.unmount()
  })

  it('shows the list only once the dropdown is open, and closes it on Escape', async () => {
    const w = await open()
    await w.findAll('.cmt-pill').find((b) => b.text() === 'Boss kills or clues').trigger('click')
    await flushPromises()
    expect(w.find('.cap-panel').exists()).toBe(false)
    expect(w.find('.cap-trigger').text()).toContain('Choose a boss or activity')
    await w.find('.cap-trigger').trigger('click')
    expect(w.find('.cap-panel').exists()).toBe(true)
    await w.find('.cap-panel').trigger('keydown', { key: 'Escape' })
    expect(w.find('.cap-panel').exists()).toBe(false)
    w.unmount()
  })

  it('searches the list, names the competition after the pick and sends the activity', async () => {
    const w = await open()
    await w.findAll('.cmt-pill').find((b) => b.text() === 'Boss kills or clues').trigger('click')
    await flushPromises()
    await w.find('.cap-trigger').trigger('click')
    await flushPromises()
    await w.find('.cap-panel input').setValue('vork')
    expect(w.findAll('.cap-item')).toHaveLength(1)
    await w.find('.cap-item').trigger('click')
    expect(w.find('.cap-panel').exists()).toBe(false)
    expect(w.find('.cap-trigger').text()).toContain('Vorkath')
    expect(w.find('.cmt-field input[maxlength="60"]').element.value).toBe('Vorkath kill race')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.createCompetition).toHaveBeenCalledTimes(1)
    expect(clansApi.createCompetition.mock.calls[0][1]).toMatchObject({ metric: 'activity', activity: 'Vorkath', skill: '', title: 'Vorkath kill race' })
    w.unmount()
  })

  it('asks for a choice before it sends anything', async () => {
    const w = await open()
    await w.findAll('.cmt-pill').find((b) => b.text() === 'Boss kills or clues').trigger('click')
    await flushPromises()
    await w.find('.cap-trigger').trigger('click')
    await flushPromises()
    await w.find('.cmt-field input[maxlength="60"]').setValue('Snake week')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.createCompetition).not.toHaveBeenCalled()
    expect(w.find('.auth-error').text()).toContain('Choose a boss or activity')
    w.unmount()
  })
})

describe('Boss of the Week on the start page', () => {
  beforeEach(() => vi.clearAllMocks())

  it('starts a week of kills of the featured boss', async () => {
    const w = await open('botw')
    const boss = w.find('.cmt-sotw-text b').text()
    expect(WEEKLY_BOSSES).toContain(boss)
    expect(w.find('.cmt-field input[maxlength="60"]').element.value).toBe(`Boss of the Week: ${boss}`)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.createCompetition.mock.calls[0][1]).toMatchObject({ metric: 'activity', activity: boss, title: `Boss of the Week: ${boss}` })
    w.unmount()
  })

  it('lets you pick any boss, and only bosses are listed', async () => {
    const w = await open('botw')
    await w.findAll('.cmt-pill').find((b) => b.text() === 'All bosses').trigger('click')
    await flushPromises()
    await w.find('.cap-trigger').trigger('click')
    expect(w.findAll('.cap-item b').map((b) => b.text())).toEqual(['Zulrah', 'Vorkath', 'Collections Logged'].filter((n) => n !== 'Collections Logged'))
    await w.findAll('.cap-item').find((i) => i.text().includes('Vorkath')).trigger('click')
    expect(w.find('.cmt-sotw-text b').text()).toBe('Vorkath')
    expect(w.find('.cmt-sotw-label').text()).toBe('Your pick')
    w.unmount()
  })

  it('follows the kind the page picks while it is open', async () => {
    const w = await open('sotw')
    expect(w.find('.cmt-sotw-label').text()).toMatch(/skill|pick/i)
    await w.setProps({ kind: 'botw' })
    expect(WEEKLY_BOSSES).toContain(w.find('.cmt-sotw-text b').text())
    await w.setProps({ kind: 'custom' })
    expect(w.find('.cmt-sotw').exists()).toBe(false)
    expect(w.findAll('.cmt-pill').map((b) => b.text())).toContain('Boss kills or clues')
    w.unmount()
  })
})
