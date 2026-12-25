// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanStartView from '@/views/ClanStartView.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { get: vi.fn(), createCompetition: vi.fn(), createBingo: vi.fn() } }))
vi.mock('@/api/players', () => ({ playersApi: { activityBoards: vi.fn(async () => ({ activities: [] })), activities: vi.fn(async () => ({ activities: [] })) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

const view = (canManage = true) => ({
  clan: { slug: 'iron-clan', name: 'Iron Clan' },
  members: [{ username: 'zezima', displayName: 'Zezima', overallLevel: 2200 }],
  viewer: { role: canManage ? 'owner' : 'member', canManage },
})
const Stub = { template: '<div />' }

async function mountAt(url) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/clans/:slug/start', name: 'clanStart', component: ClanStartView },
      { path: '/clans/:slug', name: 'clan', component: Stub },
      { path: '/clans', name: 'clans', component: Stub },
      { path: '/competitions/:id', name: 'competition', component: Stub },
      { path: '/clans/:slug/bingo/:id', name: 'clanBingo', component: Stub },
    ],
  })
  router.push(url)
  await router.isReady()
  const w = mount(ClanStartView, { global: { plugins: [router] } })
  await flushPromises()
  return { w, router }
}

beforeEach(() => vi.clearAllMocks())

describe('the start a competition page', () => {
  it('offers the four kinds and opens on Skill of the Week', async () => {
    clansApi.get.mockResolvedValue(view())
    const { w } = await mountAt('/clans/iron-clan/start')
    expect(w.findAll('.cst-modes .cmt-mode').map((m) => m.find('b').text())).toEqual(['Skill of the Week', 'Boss of the Week', 'Bingo', 'Custom'])
    expect(w.find('.cmt-sotw').exists()).toBe(true)
    expect(w.find('.cbg-form').exists()).toBe(false)
  })

  it('switches to the bingo setup and keeps the choice in the address', async () => {
    clansApi.get.mockResolvedValue(view())
    const { w, router } = await mountAt('/clans/iron-clan/start')
    await w.findAll('.cst-modes .cmt-mode')[2].trigger('click')
    await flushPromises()
    expect(w.find('.cbg-form').exists()).toBe(true)
    expect(router.currentRoute.value.query.kind).toBe('bingo')
  })

  it('opens straight on bingo from ?kind=bingo', async () => {
    clansApi.get.mockResolvedValue(view())
    const { w } = await mountAt('/clans/iron-clan/start?kind=bingo')
    expect(w.find('.cbg-form').exists()).toBe(true)
    expect(w.findAll('.cst-modes .cmt-mode')[2].classes()).toContain('on')
  })

  it('goes to the new competition once it is started', async () => {
    clansApi.get.mockResolvedValue(view())
    clansApi.createCompetition.mockResolvedValue({ id: 42, title: 'Skill of the Week: Mining' })
    const { w, router } = await mountAt('/clans/iron-clan/start')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('competition')
    expect(router.currentRoute.value.params.id).toBe('42')
  })

  it('Cancel goes back to the clan page', async () => {
    clansApi.get.mockResolvedValue(view())
    const { w, router } = await mountAt('/clans/iron-clan/start')
    await w.findAll('.cmt-actions .btn-ghost')[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('clan')
  })

  it('tells people who are not owners or moderators, and shows no form', async () => {
    clansApi.get.mockResolvedValue(view(false))
    const { w } = await mountAt('/clans/iron-clan/start')
    expect(w.text()).toMatch(/Only owners and moderators/)
    expect(w.find('form').exists()).toBe(false)
  })

  it('says so when the clan does not exist', async () => {
    const { ApiError } = await import('@/api/client')
    clansApi.get.mockRejectedValue(new ApiError('nope', 404))
    const { w } = await mountAt('/clans/nope/start')
    expect(w.text()).toMatch(/Clan not found/)
  })
})
