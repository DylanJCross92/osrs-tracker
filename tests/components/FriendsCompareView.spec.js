// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import FriendsCompareView from '../../src/views/FriendsCompareView.vue'

const compare = vi.hoisted(() => vi.fn())
vi.mock('@/api/friends', () => ({ friendsApi: { compare } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', async () => {
  const { ref } = await import('vue')
  return { useAuth: () => ({ selectedProfile: ref({ username: 'dylan' }) }) }
})

const skills = (mining, attack, week = 0) => ({ Mining: { level: mining, xp: mining * 150000, week }, Attack: { level: attack, xp: attack * 20000, week: 0 } })
const list = {
  me: { username: 'dylan', displayName: 'Dylan', mode: 'main' },
  total: 3,
  people: [
    { username: 'dylan', displayName: 'Dylan', mode: 'main', overallLevel: 2000, overallXp: 5e8, weekGain: 12000, skills: skills(99, 80, 9000) },
    { username: 'mira', displayName: 'Mira', mode: 'main', overallLevel: 1800, overallXp: 3e8, weekGain: 3000, skills: skills(99, 90) },
  ],
}

describe('FriendsCompareView', () => {
  let w
  const open = async () => {
    w = mount(FriendsCompareView, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
    await flushPromises()
  }
  const cells = (name) => w.findAll(`[data-row="${name}"] td`)
  const vals = (name) => cells(name).map((c) => c.find('.frc-val').text())
  const order = () => w.findAll('tbody tr:not(.frc-group)').map((r) => r.attributes('data-row'))
  beforeEach(() => {
    compare.mockReset()
    compare.mockResolvedValue(list)
  })

  it('shows a skeleton while it loads, then a table with a column for you and each friend', async () => {
    let done
    compare.mockReturnValueOnce(new Promise((r) => (done = r)))
    w = mount(FriendsCompareView, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
    expect(w.find('.frc-sk').exists()).toBe(true)
    done(list)
    await flushPromises()
    expect(w.find('.frc-sk').exists()).toBe(false)
    expect(compare).toHaveBeenCalledWith('dylan')
    expect(w.findAll('thead th').map((t) => t.text())).toEqual(['Skill', 'You', 'Mira'])
    expect(order()).toHaveLength(25)
    expect(order()[0]).toBe('Overall')
  })

  it('has one plain line for each skill and none for groups', async () => {
    await open()
    expect(w.find('.frc-group').exists()).toBe(false)
    expect(order().slice(0, 4)).toEqual(['Overall', 'Attack', 'Defence', 'Strength'])
    expect(new Set(order().slice(1)).size).toBe(24)
  })

  it('makes the leader of each row a little heavier and puts nothing beside your own figure', async () => {
    await open()
    expect(vals('Overall')).toEqual(['2,000', '1,800'])
    expect(cells('Attack')[1].classes()).toContain('is-best')
    expect(cells('Attack')[0].classes()).toContain('is-me')
    expect(cells('Overall')[0].text()).toBe('2,000')
    // 99 each in Mining: nobody leads.
    expect(cells('Mining').map((c) => c.classes('is-best'))).toEqual([false, false])
  })

  it('puts a green up arrow by a friend you are ahead of and a red down arrow by one who is ahead of you, and no gap written beside it', async () => {
    await open()
    // You are on 80 Attack and Mira on 90: she is ahead by 10.
    const behind = w.find('[data-row="Attack"] .frc-vs')
    expect(behind.attributes('data-vs')).toBe('behind')
    expect(behind.classes()).toContain('is-down')
    expect(behind.text()).toBe('')
    expect(behind.attributes('title')).toBe('Mira is ahead of you by 10')
    // Overall you are ahead.
    const ahead = w.find('[data-row="Overall"] .frc-vs')
    expect(ahead.attributes('data-vs')).toBe('ahead')
    expect(ahead.classes()).toContain('is-up')
    expect(ahead.attributes('title')).toBe('You are ahead of Mira by 200')
    // Level (99 v 99) has no arrow, and your own cell has none.
    expect(w.find('[data-row="Mining"] .frc-vs').exists()).toBe(false)
    expect(cells('Overall')[0].find('.frc-vs').exists()).toBe(false)
  })

  it('never fills a cell with colour: the colour is only on the arrows and the text', async () => {
    await open()
    expect(w.findAll('td').some((c) => c.attributes('style'))).toBe(false)
    expect(w.find('.frc-table').html()).not.toMatch(/rgba?\(/)
  })

  it('names the skill you are closest to overtaking and the one you lead by the most', async () => {
    await open()
    const spot = (key) => w.find(`[data-spot="${key}"]`)
    // Attack is the only skill Mira leads, so it is both the closest and the furthest.
    expect(spot('closest').text()).toContain('Attack')
    expect(spot('closest').text()).toContain('10 levels behind Mira')
    expect(spot('furthest').text()).toContain('Attack')
    expect(spot('strongest').exists()).toBe(false)

    w.unmount()
    compare.mockResolvedValueOnce({ ...list, people: [list.people[0], { ...list.people[1], skills: skills(90, 90) }] })
    await open()
    expect(spot('strongest').text()).toContain('Mining')
    expect(spot('strongest').text()).toContain('9 levels ahead of Mira')
    expect(spot('strongest').find('.frc-spot-line').classes()).toContain('is-up')
    // You still trail in Attack.
    expect(spot('closest').text()).toContain('Attack')
  })

  it('switches to XP and to this week\'s gains, which are green with a plus', async () => {
    await open()
    await w.find('[data-mode="xp"]').trigger('click')
    expect(vals('Overall')).toEqual(['500M', '300M'])
    // The gap is in XP now, in the hover text.
    expect(w.find('[data-row="Overall"] .frc-vs').attributes('title')).toContain('by 200M')
    expect(w.find('[data-spot="closest"]').text()).toContain('XP behind Mira')
    await w.find('[data-mode="week"]').trigger('click')
    expect(vals('Mining')).toEqual(['+9K', '-'])
    expect(cells('Mining')[0].classes()).toContain('is-gain')
    expect(cells('Mining')[1].classes()).not.toContain('is-gain')
  })

  it('has no control for reordering the skills', async () => {
    await open()
    expect(w.find('[data-order]').exists()).toBe(false)
  })

  it('says how many friends are shown when there are more', async () => {
    await open()
    expect(w.find('.frc-note').text()).toBe('Showing your 1 most active of 3 friends.')
  })

  it('explains when there is nobody to compare with, or no profile, or it fails', async () => {
    compare.mockResolvedValueOnce({ me: list.me, total: 0, people: [list.people[0]] })
    await open()
    expect(w.text()).toContain('Add a friend to compare skills with')
    w.unmount()
    compare.mockResolvedValueOnce({ me: null, total: 0, people: [] })
    await open()
    expect(w.text()).toContain('Claim your profile first')
    w.unmount()
    compare.mockRejectedValueOnce(new Error('down'))
    await open()
    expect(w.text()).toContain('Could not load your friends right now')
  })
})
