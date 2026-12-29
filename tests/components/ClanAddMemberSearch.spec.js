// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import ClanAddMember from '@/components/clans/ClanAddMember.vue'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn(), named: vi.fn(), some: vi.fn() } }))
vi.mock('@/api/clans', () => ({ clansApi: { addMember: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
import { clansApi } from '@/api/clans'

const found = (name) => ({ username: name, displayName: name, overallLevel: 1500, overallXp: 1_000_000 })

describe('adding a member to a clan', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    playersApi.search.mockReset().mockResolvedValue([found('Kara'), found('Kim')])
  })
  afterEach(() => vi.useRealTimers())

  it('searches from the first letter, leaves out members and keeps only what still matches', async () => {
    const w = mount(ClanAddMember, { props: { slug: 'c', members: ['kim'] }, global: { plugins: [createPinia()], stubs: { CompareSuggest: { props: ['options'], template: '<ul><li v-for="o in options" :key="o.username">{{ o.displayName }}</li></ul>' } } } })
    const input = w.find('input')
    await input.trigger('focus')
    await input.setValue('k')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    expect(playersApi.search).toHaveBeenLastCalledWith('k', { short: true })
    expect(w.findAll('li').map((li) => li.text())).toEqual(['Kara'])
    await input.setValue('kz')
    await flushPromises()
    expect(w.findAll('li')).toHaveLength(0)
  })

  it('when asking first, a picked player waits for Add to clan, then is added once', async () => {
    clansApi.addMember.mockReset().mockResolvedValue({ player: { displayName: 'Kara' } })
    const Suggest = { props: ['options'], emits: ['pick'], template: '<ul><li v-for="o in options" :key="o.username" @click="$emit(\'pick\', o)">{{ o.displayName }}</li></ul>' }
    const w = mount(ClanAddMember, { props: { slug: 'c', members: [], confirm: true }, global: { plugins: [createPinia()], stubs: { CompareSuggest: Suggest } } })
    const input = w.find('input')
    await input.trigger('focus')
    await input.setValue('ka')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    await w.find('li').trigger('click')
    expect(clansApi.addMember).not.toHaveBeenCalled()
    expect(w.find('.clan-add-chip').text()).toContain('Kara')
    expect(w.find('input').exists()).toBe(false)
    await w.find('.clan-add-go').trigger('click')
    await flushPromises()
    expect(clansApi.addMember).toHaveBeenCalledTimes(1)
    expect(clansApi.addMember).toHaveBeenCalledWith('c', 'Kara')
    expect(w.emitted('added')).toHaveLength(1)
  })

  it('picking someone else instead takes the choice back without adding anyone', async () => {
    clansApi.addMember.mockReset()
    const Suggest = { props: ['options'], emits: ['pick'], template: '<ul><li v-for="o in options" :key="o.username" @click="$emit(\'pick\', o)">{{ o.displayName }}</li></ul>' }
    const w = mount(ClanAddMember, { props: { slug: 'c', members: [], confirm: true }, global: { plugins: [createPinia()], stubs: { CompareSuggest: Suggest } } })
    const input = w.find('input')
    await input.trigger('focus')
    await input.setValue('ka')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    await w.find('li').trigger('click')
    await w.find('.clan-add-x').trigger('click')
    await flushPromises()
    expect(w.find('input').exists()).toBe(true)
    expect(clansApi.addMember).not.toHaveBeenCalled()
  })
})
