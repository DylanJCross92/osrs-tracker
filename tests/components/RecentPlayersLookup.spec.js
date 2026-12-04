// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({ playersApi: { some: vi.fn(), named: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const show = async () => {
  vi.resetModules()
  const { default: RecentPlayers } = await import('@/components/RecentPlayers.vue')
  const { playersApi: api } = await import('@/api/players')
  const w = mount(RecentPlayers, { global: { plugins: [createPinia()], stubs: { PlayerSuggestRow: { props: ['option'], template: '<span class="row">{{ option?.displayName }}</span>' } } } })
  await flushPromises()
  return { w, api }
}

describe('the recent searches under a search box', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  it('downloads nothing for someone who has not searched yet', async () => {
    const { api } = await show()
    expect(api.some).not.toHaveBeenCalled()
  })

  it('there is no way left to ask for every player at once', () => {
    expect(playersApi.list).toBeUndefined()
  })
})
