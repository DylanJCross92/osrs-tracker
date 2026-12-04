// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import CompareView from '@/views/CompareView.vue'
import { playersApi } from '@/api/players'

const row = (id, name, week) => ({ id, username: name, displayName: name, mode: 'main', latest: { overallLevel: 1500 + id, overallXp: 5_000_000, skills: {} }, gains: { week: { xp: week } } })
vi.mock('@/api/players', () => ({ playersApi: { topWeek: vi.fn(), named: vi.fn(), some: vi.fn(async () => ({ players: [] })), search: vi.fn(async () => []) } }))
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), RouterLink: { template: '<a><slot /></a>' } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

describe('what an empty compare box suggests', () => {
  it('asks only for the week\'s top gainers and shows their stats', async () => {
    localStorage.clear()
    playersApi.topWeek.mockResolvedValue({ players: [row(1, 'Alpha', 900_000), row(2, 'Bravo', 400_000)] })
    setActivePinia(createPinia())
    const w = mount(CompareView, { attachTo: document.body, global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
    await flushPromises()
    await w.find('[aria-label="Second player"]').trigger('focus')
    await flushPromises()
    expect(playersApi.topWeek).toHaveBeenCalledTimes(1)
    expect(playersApi.named).not.toHaveBeenCalled()
    expect(w.text()).toContain('Alpha')
    expect(w.text()).toContain('1,501')
    w.unmount()
  })
})
