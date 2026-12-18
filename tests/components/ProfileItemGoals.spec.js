// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const T = '2026-12-10T12:00:00.000Z'
const itemGoals = vi.fn()
const setItemGoals = vi.fn(async () => ({}))
vi.mock('@/api/goals', () => ({ goalsApi: { itemGoals: (...a) => itemGoals(...a), setItemGoals: (...a) => setItemGoals(...a) } }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn: ref(true), selectedProfile: ref({ username: 'tester' }) }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 381 }] })) } }))
vi.mock('@/api/ge', () => ({ geApi: { prices: vi.fn(async () => ({ prices: { 'bandos chestplate': [18000000, 17000000, 'bandos-chestplate', null] } })) } }))

import ProfileItemGoals from '@/components/itemgoals/ProfileItemGoals.vue'
import { reloadItemGoals } from '@/composables/useItemGoals'

const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const mountIt = async (props) => {
  const w = mount(ProfileItemGoals, { props: { username: 'tester', displayName: 'Tester', playerId: 7, ...props }, global: { stubs } })
  await flushPromises()
  return w
}

describe('item goals on a profile', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    itemGoals.mockReset()
    setItemGoals.mockClear()
  })

  it('leaves out the ones hidden from their cards, and sends the owner\'s list up before reading it', async () => {
    localStorage.setItem('tickgains-item-goals-v1', JSON.stringify([{ id: 'twisted-bow', addedAt: T, hidden: true }]))
    reloadItemGoals()
    itemGoals.mockResolvedValue({ show: true, goals: [{ id: 'twisted-bow', addedAt: T, hidden: true }] })
    const w = await mountIt({ isOwner: true })
    expect(setItemGoals).toHaveBeenCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'twisted-bow', hidden: true })] })
    expect(w.find('.ig-row').exists()).toBe(false)
    expect(w.text()).not.toContain('Track the odds')
  })

  it('shows nothing to a visitor when the profile has none', async () => {
    itemGoals.mockResolvedValue({ show: false, goals: [] })
    const w = await mountIt()
    expect(w.html()).not.toContain('item goals')
    expect(w.find('.ig-row').exists()).toBe(false)
  })

  it('shows the owner a way to set one', async () => {
    itemGoals.mockResolvedValue({ show: false, goals: [] })
    const w = await mountIt({ isOwner: true })
    expect(w.text()).toContain('Track the odds and show them here')
  })

  it('lists what is wanted with the odds from the kill count, got items last, without buttons', async () => {
    itemGoals.mockResolvedValue({
      show: true,
      goals: [
        { id: 'twisted-bow', addedAt: T, gotAt: T, startKc: null, kills: null },
        { id: 'bandos-chestplate', addedAt: T, gotAt: null, startKc: 100, kills: null },
        { id: 'not-a-real-item', addedAt: T, gotAt: null },
      ],
    })
    const w = await mountIt()
    expect(w.text()).toContain("Tester's item goals")
    const rows = w.findAll('.ig-row')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Bandos chestplate')
    expect(rows[0].text()).toContain('63%')
    expect(rows[0].text()).toContain('281 since you set this goal')
    expect(rows[1].text()).toContain('Twisted bow')
    expect(rows[1].text()).toContain('Completed')
    expect(w.find('.ig-got').exists()).toBe(false)
    expect(w.find('.ig-remove').exists()).toBe(false)
  })
})
