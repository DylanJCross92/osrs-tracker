// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const player = ref({ id: 7, username: 'tester', displayName: 'Tester', latest: { overallLevel: 1000, capturedAt: new Date().toISOString() } })
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player, loading: ref(false), error: ref(''), levels: ref(null), xp: ref(null), load: vi.fn(), clear: vi.fn(), name: ref('Tester') }) }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 381 }] })) } }))
vi.mock('@/api/ge', () => ({ geApi: { prices: vi.fn(async () => ({ prices: { 'bandos chestplate': [18000000, 17000000, 'bandos-chestplate', null] } })) } }))
vi.mock('@/api/feedback', () => ({ feedbackApi: { send: vi.fn(async () => ({ ok: true })) } }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

import ItemGoalsView from '@/views/ItemGoalsView.vue'
import { reloadItemGoals } from '@/composables/useItemGoals'
import { feedbackApi } from '@/api/feedback'

const stubs = { GuideWho: true, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const mountIt = async () => {
  const w = mount(ItemGoalsView, { global: { stubs } })
  await flushPromises()
  return w
}

describe('the item goals page', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
  })

  it('starts with a picker and adds an item as a goal that is kept in the browser', async () => {
    const w = await mountIt()
    expect(w.text()).toContain('Pick your first item')
    await w.find('button[aria-label="Add Bandos chestplate to your goals"]').trigger('click')
    await flushPromises()
    expect(w.findAll('.ig-row')).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem('tickgains-item-goals-v1'))[0]).toMatchObject({ id: 'bandos-chestplate', gotAt: null, startKc: 381 })
    // The added item leaves the picker.
    expect(w.find('button[aria-label="Add Bandos chestplate to your goals"]').exists()).toBe(false)
  })

  it('shows the odds from the hiscores kill count, and the price', async () => {
    const w = await mountIt()
    await w.find('button[aria-label="Add Bandos chestplate to your goals"]').trigger('click')
    await flushPromises()
    const row = w.find('.ig-row').text()
    expect(row).toContain('381 kills')
    expect(row).toContain('63%')
    expect(row).toContain('1 in 381')
    expect(row).toContain('17.5M gp')
  })

  it('moves an item to Got and back, and removes it', async () => {
    const w = await mountIt()
    await w.find('button[aria-label="Add Bandos chestplate to your goals"]').trigger('click')
    await flushPromises()
    await w.find('.ig-got').trigger('click')
    expect(w.find('#ig-got').exists()).toBe(true)
    expect(w.text()).toContain('Everything on your list is done')
    await w.find('.ig-row .btn-text').trigger('click')
    expect(w.find('#ig-got').exists()).toBe(false)
    await w.find('.ig-remove').trigger('click')
    expect(w.findAll('.ig-row')).toHaveLength(0)
  })

  it('narrows the picker by search and by group', async () => {
    const w = await mountIt()
    await w.find('input[type="search"]').setValue('zulrah')
    expect(w.findAll('.ig-pick li').length).toBe(3)
    await w.find('input[type="search"]').setValue('')
    const capes = w.findAll('.ig-groups button').find((b) => b.text() === 'Capes')
    await capes.trigger('click')
    expect(w.findAll('.ig-pick li').length).toBe(2)
  })

  it('sends a suggested item as an idea', async () => {
    const w = await mountIt()
    await w.find('.ig-suggest-field input').setValue('Dragon hunter lance')
    await w.find('.ig-suggest').trigger('submit')
    await flushPromises()
    expect(feedbackApi.send).toHaveBeenCalledWith(expect.objectContaining({ kind: 'idea', message: 'Item goal suggestion: Dragon hunter lance', page: '/planner/items' }))
    expect(w.text()).toContain('Thanks')
  })

  it('only shows its own name box while nobody is chosen (the player bar covers the rest)', async () => {
    expect((await mountIt()).findComponent({ name: 'GuideWho' }).exists()).toBe(false)
    const was = player.value
    player.value = null
    const w = await mountIt()
    expect(w.findComponent({ name: 'GuideWho' }).exists()).toBe(true)
    player.value = was
  })
})
