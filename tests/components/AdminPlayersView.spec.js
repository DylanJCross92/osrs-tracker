import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AdminPlayersView from '@/views/AdminPlayersView.vue'
import { adminPlayersApi } from '@/api/adminPlayers'

vi.mock('@/api/adminPlayers', () => ({ adminPlayersApi: { list: vi.fn() } }))

const player = (id) => ({ id, username: `p${id}`, displayName: `P${id}`, mode: 'main', hasBoth: false, level: 1, xp: 1, xpGained: 0, levelsGained: 0, added: '2026-12-01', checked: null, followers: 0, oldNames: [], owner: null })
// 120 players, 50 at a time.
const answer = ({ page }) => ({ total: 120, page, pageSize: 50, players: Array.from({ length: Math.min(50, 120 - (page - 1) * 50) }, (_, i) => player((page - 1) * 50 + i + 1)) })

let reachEnd
const stubs = { RouterLink: RouterLinkStub, PlayerAvatar: true, HardcoreTag: true, ChangeNameDialog: true }
const rows = (w) => w.findAll('.ap-list li')

describe('Player Management list', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    adminPlayersApi.list.mockImplementation(async (q) => answer(q))
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) {
        reachEnd = () => callback([{ isIntersecting: true }])
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('brings in more players each time the end comes into view, until there are none left', async () => {
    const w = mount(AdminPlayersView, { global: { stubs } })
    await flushPromises()
    expect(rows(w)).toHaveLength(50)
    reachEnd()
    // Coming into view again while the next ones are on their way asks for nothing more.
    reachEnd()
    await flushPromises()
    expect(rows(w)).toHaveLength(100)
    reachEnd()
    await flushPromises()
    reachEnd()
    await flushPromises()
    expect(rows(w)).toHaveLength(120)
    expect(adminPlayersApi.list.mock.calls.map((c) => c[0].page)).toEqual([1, 2, 3])
  })

  it('offers a button when the next players could not be read', async () => {
    const w = mount(AdminPlayersView, { global: { stubs } })
    await flushPromises()
    adminPlayersApi.list.mockRejectedValueOnce(new Error('Offline'))
    reachEnd()
    await flushPromises()
    expect(w.text()).toContain('Offline')
    await w.find('.ap-end button').trigger('click')
    await flushPromises()
    expect(rows(w)).toHaveLength(100)
    expect(w.text()).not.toContain('Offline')
  })

  it('asks for only the claimed players when that is ticked', async () => {
    const w = mount(AdminPlayersView, { global: { stubs } })
    await flushPromises()
    await w.find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(adminPlayersApi.list.mock.calls.at(-1)[0]).toEqual({ q: '', sort: 'newest', claimed: true, page: 1 })
    reachEnd()
    await flushPromises()
    expect(adminPlayersApi.list.mock.calls.at(-1)[0]).toMatchObject({ claimed: true, page: 2 })
  })

  it('starts again from the top for a new order', async () => {
    const w = mount(AdminPlayersView, { global: { stubs } })
    await flushPromises()
    reachEnd()
    await flushPromises()
    await w.find('select').setValue('xp')
    await flushPromises()
    expect(rows(w)).toHaveLength(50)
    expect(adminPlayersApi.list.mock.calls.at(-1)[0]).toEqual({ q: '', sort: 'xp', page: 1 })
  })
})
