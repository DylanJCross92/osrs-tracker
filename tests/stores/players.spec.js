import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePlayersStore } from '@/stores/players'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({
  playersApi: { named: vi.fn(), some: vi.fn(), add: vi.fn(), refresh: vi.fn(), checkWomHistory: vi.fn(), importStatus: vi.fn() },
}))

const player = (id, name, extra = {}) => ({ id, username: name, displayName: name, mode: 'main', womImportStatus: 'done', ...extra })

describe('the players store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  it('swaps an added or refreshed player in on their own', async () => {
    playersApi.add.mockResolvedValue({ player: player(1, 'a', { badge: 'old' }) })
    playersApi.refresh.mockResolvedValue({ player: player(1, 'a', { badge: 'new' }) })
    const store = usePlayersStore()
    await store.addPlayer('a')
    await store.refreshPlayer(1)
    expect(store.players).toHaveLength(1)
    expect(store.players[0].badge).toBe('new')
    expect(playersApi.named).not.toHaveBeenCalled()
    expect(playersApi.some).not.toHaveBeenCalled()
  })

  it('asks only about the importing player, until the import is done', async () => {
    playersApi.add.mockResolvedValue({ player: player(3, 'c', { womImportStatus: 'pending' }) })
    playersApi.importStatus.mockResolvedValueOnce([{ id: 3, womImportStatus: 'running', womImportedCount: null }])
    playersApi.importStatus.mockResolvedValue([{ id: 3, womImportStatus: 'done', womImportedCount: 42 }])
    const store = usePlayersStore()
    await store.addPlayer('c')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(playersApi.importStatus).toHaveBeenLastCalledWith([3])
    expect(store.players[0].womImportStatus).toBe('running')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(store.players[0]).toMatchObject({ womImportStatus: 'done', womImportedCount: 42 })
    await vi.advanceTimersByTimeAsync(120_000)
    expect(playersApi.importStatus).toHaveBeenCalledTimes(2)
  })

  it('does not start polling just because a name that was read is still importing', async () => {
    playersApi.named.mockResolvedValue({ player: player(1, 'a', { womImportStatus: 'pending' }), hardcore: null })
    const store = usePlayersStore()
    await store.loadPlayer('a')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(playersApi.importStatus).not.toHaveBeenCalled()
  })

  it('never has two checks in flight, and slows down the longer it waits', async () => {
    let answer
    playersApi.importStatus.mockReturnValue(new Promise((r) => (answer = r)))
    const store = usePlayersStore()
    store.watchImport(5)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(playersApi.importStatus).toHaveBeenCalledTimes(1)
    playersApi.importStatus.mockResolvedValue([{ id: 5, womImportStatus: 'pending', womImportedCount: null }])
    answer([{ id: 5, womImportStatus: 'pending', womImportedCount: null }])
    await vi.advanceTimersByTimeAsync(11 * 60_000)
    playersApi.importStatus.mockClear()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(playersApi.importStatus).toHaveBeenCalledTimes(2)
  })
})

describe('reading one name', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })

  it('puts both of its characters in, once however many ask at the same time', async () => {
    playersApi.named.mockResolvedValue({ player: player(1, 'a'), hardcore: player(2, 'a', { mode: 'hardcore' }) })
    const store = usePlayersStore()
    await Promise.all([store.loadPlayer('A'), store.loadPlayer('a')])
    expect(playersApi.named).toHaveBeenCalledTimes(1)
    expect(store.players.map((p) => p.id)).toEqual([1])
    expect(store.hardcorePlayers.map((p) => p.id)).toEqual([2])
  })

  it('reads it afresh the next time it is asked for', async () => {
    playersApi.named.mockResolvedValue({ player: player(1, 'a'), hardcore: null })
    const store = usePlayersStore()
    await store.loadPlayer('a')
    await store.loadPlayer('a')
    expect(playersApi.named).toHaveBeenCalledTimes(2)
  })

  it('leaves the lists alone for a name that is not tracked', async () => {
    playersApi.named.mockResolvedValue({ player: null, hardcore: null })
    const store = usePlayersStore()
    await store.loadPlayer('nobody')
    expect(store.players).toEqual([])
  })
})

describe('reading several names', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    setActivePinia(createPinia())
    playersApi.some.mockResolvedValue({ players: [] })
  })
  afterEach(() => vi.useRealTimers())

  it('asks for them together, and not again while they are fresh', async () => {
    const store = usePlayersStore()
    await Promise.all([store.lookUp(['Aa', 'bbb', 'aa']), store.lookUp(['bbb'])])
    expect(playersApi.some.mock.calls).toEqual([[['aa', 'bbb']]])
    await store.lookUp(['aa', 'cccc'])
    expect(playersApi.some).toHaveBeenLastCalledWith(['cccc'])
    vi.advanceTimersByTime(6 * 60_000)
    await store.lookUp(['aa'])
    expect(playersApi.some).toHaveBeenLastCalledWith(['aa'])
  })

  it('asks for nothing when there is no name worth asking about', async () => {
    const store = usePlayersStore()
    await store.lookUp([])
    await store.lookUp(['', 'far too long a name'])
    expect(playersApi.some).not.toHaveBeenCalled()
  })

  it('splits a long list into requests the server accepts', async () => {
    const store = usePlayersStore()
    await store.lookUp(Array.from({ length: 45 }, (_, i) => `p${i}`))
    expect(playersApi.some.mock.calls.map(([names]) => names.length)).toEqual([20, 20, 5])
  })

  it('asks again after a request that failed', async () => {
    playersApi.some.mockRejectedValueOnce(new Error('offline'))
    const store = usePlayersStore()
    await expect(store.lookUp(['aa'])).rejects.toThrow('offline')
    await store.lookUp(['aa'])
    expect(playersApi.some).toHaveBeenCalledTimes(2)
  })
})
