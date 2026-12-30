import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/api/players', () => ({ playersApi: { some: vi.fn() } }))
import { playersApi } from '@/api/players'
import { loadQuick, peekQuick, _resetQuick } from '@/utils/playerQuick'

const row = (username, extra = {}) => ({ username, displayName: username, mode: 'main', ...extra })

describe('player quick stats', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    _resetQuick()
  })

  it('asks for names that come together in one request, and answers each', async () => {
    playersApi.some.mockResolvedValue({ players: [row('Ann'), row('Bob')] })
    const a = loadQuick('Ann')
    const b = loadQuick('bob')
    await vi.advanceTimersByTimeAsync(60)
    expect((await a).username).toBe('Ann')
    expect((await b).username).toBe('Bob')
    expect(playersApi.some).toHaveBeenCalledTimes(1)
    expect(playersApi.some).toHaveBeenCalledWith(['ann', 'bob'])
  })

  it('keeps what it has been told, so the same name is not asked for again', async () => {
    playersApi.some.mockResolvedValue({ players: [row('Ann')] })
    const first = loadQuick('Ann')
    await vi.advanceTimersByTimeAsync(60)
    await first
    expect(peekQuick('ANN').row.username).toBe('Ann')
    await loadQuick('Ann')
    expect(playersApi.some).toHaveBeenCalledTimes(1)
  })

  it('prefers the normal account over a Hardcore Worlds character of the same name', async () => {
    playersApi.some.mockResolvedValue({ players: [row('Ann', { mode: 'hardcore' }), row('Ann')] })
    const p = loadQuick('Ann')
    await vi.advanceTimersByTimeAsync(60)
    expect((await p).mode).toBe('main')
  })

  it('answers null for a name that is not tracked, and does not keep a failure', async () => {
    playersApi.some.mockResolvedValueOnce({ players: [] })
    const none = loadQuick('Nobody')
    await vi.advanceTimersByTimeAsync(60)
    expect(await none).toBe(null)
    expect(peekQuick('nobody')).toEqual({ row: null })

    playersApi.some.mockRejectedValueOnce(new Error('429'))
    const failed = loadQuick('Eve')
    await vi.advanceTimersByTimeAsync(60)
    expect(await failed).toBe(null)
    expect(peekQuick('eve')).toBe(null)
  })
})
