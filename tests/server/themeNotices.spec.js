import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ wins: {}, owners: {} }))
const inbox = vi.hoisted(() => ({ addNotification: vi.fn(async () => true), ownerOfPlayer: vi.fn() }))
vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn(async (sql, [id]) => ({ rows: [{ username: `player ${id}`, wins: db.wins[id] || 1 }] })) } }))
vi.mock('../../server/src/services/inbox.service.js', () => inbox)

import { tellNewKeepers } from '../../server/src/services/themeNotices.service.js'
import { isTypeMuted } from '../../server/src/utils/noticeGroups.js'

describe('telling campfire winners about their themes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.wins = { 1: 1, 2: 12, 3: 4 }
    inbox.ownerOfPlayer.mockImplementation(async (id) => (id === 3 ? null : 100 + id))
  })

  it('tells each claimed keeper once, with a link that tries Firekeeper on', async () => {
    await tellNewKeepers([1, 1, 3])
    expect(inbox.addNotification).toHaveBeenCalledTimes(1)
    expect(inbox.addNotification).toHaveBeenCalledWith(101, expect.objectContaining({ type: 'theme_unlocked', link: '/player/player%201?themes=firekeeper', dedupeKey: 'theme:firekeeper:1' }))
  })

  it('adds Eternal flame at ten wins, and carries on past a failure', async () => {
    inbox.ownerOfPlayer.mockRejectedValueOnce(new Error('down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await tellNewKeepers([1, 2])
    expect(inbox.addNotification.mock.calls.map(([user, n]) => [user, n.dedupeKey])).toEqual([[102, 'theme:firekeeper:2'], [102, 'theme:eternal:2']])
  })

  it('can be switched off with the other notices about your own progress', () => {
    expect(isTypeMuted('theme_unlocked', ['mine'])).toBe(true)
  })
})
