// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'

const route = reactive({ params: { item: 'bandos-chestplate' } })
const router = { replace: vi.fn(), push: vi.fn() }
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => router }))
const player = ref(null)
const activityHistory = vi.fn()
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn: ref(false), selectedProfile: ref(null) }) }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 381 }] })), activityHistory: (...a) => activityHistory(...a) } }))
const priceHistory = vi.fn(async () => ({ points: [{ t: 1, high: 18000000, low: 17000000, vol: 4 }] }))
vi.mock('@/api/ge', () => ({ geApi: { history: (...a) => priceHistory(...a), prices: vi.fn(async () => ({ prices: { 'bandos chestplate': [18000000, 17000000, 'bandos-chestplate', null] } })) } }))
vi.mock('@/api/goals', () => ({ goalsApi: {} }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))
vi.mock('@/composables/useLivePrices', () => ({ useLivePrices: () => ({}) }))

import ItemGoalView from '@/views/ItemGoalView.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'

const stubs = { PriceLineChart: { props: ['points'], template: '<div class="price-stub">{{ points.length }}</div>' }, RouterLink: { props: ['to'], template: '<a><slot /></a>' }, GuideWho: { template: '<div class="gw-stub" />' }, ItemWiki: { template: '<span><slot /></span>' } }
const mountIt = async () => {
  const w = mount(ItemGoalView, { global: { stubs } })
  await flushPromises()
  return w
}
const fig = (w, label) => w.findAll('.ip-figs > div').find((d) => d.find('dt').text() === label)

describe("an item goal's page", () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    route.params.item = 'bandos-chestplate'
    player.value = { id: 7, latest: { skills: { Defence: { level: 40, xp: 37224 } } } }
    router.replace.mockClear()
    // 100 kills ten days ago and 200 now: 70 a week
    const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString()
    activityHistory.mockReset().mockResolvedValue({ points: [{ at: daysAgo(10), score: 100 }, { at: daysAgo(1), score: 200 }] })
  })

  it('says how long the wait is likely to be at your own pace', async () => {
    useItemGoals().add('bandos-chestplate', 100, 'test')
    const w = await mountIt()
    expect(activityHistory).toHaveBeenCalledWith(7, 'General Graardor')
    expect(fig(w, 'Chance by now').text()).toContain('63%')
    expect(fig(w, 'Your pace').find('input').element.value).toBe('70')
    // 264 kills for an even chance, at 70 a week
    expect(fig(w, 'Even chance in').text()).toContain('about 4 weeks')
    expect(fig(w, 'Even chance in').text()).toContain('264 more kills')
    expect(w.find('.ioc').exists()).toBe(true)
    expect(w.text()).toContain('281 kills since you set this goal')
    expect(w.text()).toContain('You are 40')
    // what the training would take, from their own XP, with the button to plan it
    expect(w.find('.ip-train li').text()).toContain('Defence 40–')
    expect(w.find('.ip-total').text()).toContain('of training')
    expect(w.find('.ip-plan').text()).toBe('Plan the training')
    expect(w.find('.ip-more').text()).toContain('More on the item page')
    expect(w.text()).toContain('17.5M gp')
    // the price history is drawn on the page
    expect(priceHistory).toHaveBeenCalledWith('bandos-chestplate', '1m')
    expect(w.find('.price-stub').text()).toBe('1')
    await w.findAll('.ip-chart .gx-seg button').find((b) => b.text() === '1Y').trigger('click')
    await flushPromises()
    expect(priceHistory).toHaveBeenLastCalledWith('bandos-chestplate', '1y')
  })

  it('takes a pace typed in over the history, and goes back to it', async () => {
    useItemGoals().add('bandos-chestplate', 0, 'test')
    const w = await mountIt()
    const input = () => fig(w, 'Your pace').find('input')
    await input().setValue('264')
    await input().trigger('change')
    expect(useItemGoals().goals.value[0].pace).toBe(264)
    expect(fig(w, 'Even chance in').text()).toContain('about 7 days')
    await w.find('.ip-reset').trigger('click')
    expect(input().element.value).toBe('70')
  })

  it('keeps the rest of its actions in a three-dot menu', async () => {
    useItemGoals().add('bandos-chestplate', 0, 'test')
    const w = await mountIt()
    expect(w.find('.po-menu-list').exists()).toBe(false)
    await w.find('.po-dots').trigger('click')
    expect(w.findAll('.po-item').map((b) => b.text())).toEqual(['Remove'])
    document.body.click()
    await flushPromises()
    expect(w.find('.po-menu-list').exists()).toBe(false)
    await w.find('.po-dots').trigger('click')
    await w.find('.po-item-danger').trigger('click')
    expect(useItemGoals().goals.value).toEqual([])
    expect(router.push).toHaveBeenCalledWith({ name: 'planner' })
  })

  it('works for an item that is not a goal yet, and sets it from there', async () => {
    const w = await mountIt()
    await w.find('.ip-set').trigger('click')
    expect(useItemGoals().goals.value[0]).toMatchObject({ id: 'bandos-chestplate', startKc: 381 })
    expect(w.find('.ip-set').exists()).toBe(false)
  })

  it('goes back to My plan for an item that does not exist', async () => {
    route.params.item = 'nope'
    await mountIt()
    expect(router.replace).toHaveBeenCalledWith({ name: 'planner' })
  })
})
