import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePlayersStore } from '@/stores/players'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({
  playersApi: { list: vi.fn(), hardcoreList: vi.fn(), named: vi.fn(), add: vi.fn(), refresh: vi.fn(), checkWomHistory: vi.fn(), importStatus: vi.fn() },
}))

const player = (id, name, xp = null, extra = {}) => ({ id, username: name, displayName: name, mode: 'main', womImportStatus: 'done', gains: { day: xp == null ? null : { xp } }, ...extra })

describe('the players store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetAllMocks()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  it('reads the list once however many parts of a page ask for it first', async () => {
    playersApi.list.mockResolvedValue([player(1, 'a')])
    const store = usePlayersStore()
    await Promise.all([store.loadPlayers(), store.loadPlayers(), store.loadPlayers()])
    expect(playersApi.list).toHaveBeenCalledTimes(1)
  })

  it('puts an added or refreshed player into the list without reading it again', async () => {
    playersApi.list.mockResolvedValue([player(1, 'a', 10), player(2, 'b')])
    playersApi.add.mockResolvedValue({ player: player(3, 'c', 50) })
    playersApi.refresh.mockResolvedValue({ player: player(2, 'b', 99) })
    const store = usePlayersStore()
    await store.loadPlayers()
    await store.addPlayer('c')
    expect(store.players.map((p) => p.username)).toEqual(['c', 'a', 'b'])
    await store.refreshPlayer(2)
    expect(store.players.map((p) => p.username)).toEqual(['b', 'c', 'a'])
    expect(playersApi.list).toHaveBeenCalledTimes(1)
  })

  it('keeps a player added while the list was still on its way', async () => {
    let arrive
    playersApi.list.mockReturnValue(new Promise((r) => (arrive = r)))
    playersApi.add.mockResolvedValue({ player: player(3, 'c') })
    const store = usePlayersStore()
    const loading = store.loadPlayers()
    await store.addPlayer('c')
    arrive([player(1, 'a')])
    await loading
    expect(store.players.map((p) => p.username)).toEqual(['a', 'c'])
  })

  it('reads a list held for a while again after a refresh', async () => {
    playersApi.list.mockResolvedValue([player(1, 'a')])
    playersApi.refresh.mockResolvedValue({ player: player(1, 'a') })
    const store = usePlayersStore()
    await store.loadPlayers()
    vi.advanceTimersByTime(6 * 60_000)
    await store.refreshPlayer(1)
    expect(playersApi.list).toHaveBeenCalledTimes(2)
  })

  it('asks only about the importing player, until the import is done', async () => {
    playersApi.add.mockResolvedValue({ player: player(3, 'c', null, { womImportStatus: 'pending' }) })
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
    expect(playersApi.list).not.toHaveBeenCalled()
  })

  it('does not start polling just because the list has someone else importing', async () => {
    playersApi.list.mockResolvedValue([player(1, 'a', null, { womImportStatus: 'pending' })])
    const store = usePlayersStore()
    await store.loadPlayers()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(playersApi.importStatus).not.toHaveBeenCalled()
    expect(playersApi.list).toHaveBeenCalledTimes(1)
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

  it('puts both of its characters in, once however many ask, without reading the list', async () => {
    playersApi.named.mockResolvedValue({ player: player(1, 'a'), hardcore: player(2, 'a', null, { mode: 'hardcore' }) })
    const store = usePlayersStore()
    await Promise.all([store.loadPlayer('A'), store.loadPlayer('a')])
    expect(playersApi.named).toHaveBeenCalledTimes(1)
    expect(store.players.map((p) => p.id)).toEqual([1])
    expect(store.hardcorePlayers.map((p) => p.id)).toEqual([2])
    expect(store.loaded).toBe(false)
    expect(playersApi.list).not.toHaveBeenCalled()
  })

  it('leaves the lists alone for a name that is not tracked', async () => {
    playersApi.named.mockResolvedValue({ player: null, hardcore: null })
    const store = usePlayersStore()
    await store.loadPlayer('nobody')
    expect(store.players).toEqual([])
  })
})
