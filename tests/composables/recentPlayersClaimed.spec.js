// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = {
  players: [
    { username: 'Sealbeater', displayName: 'Sealbeater', claimed: true, latest: { overallLevel: 2036, overallXp: 111_500_000, skills: {} }, gains: { week: { xp: 4_690_000 } } },
    { username: 'Spooky', displayName: 'Spooky', claimed: false, latest: { overallLevel: 1695, overallXp: 32_000_000, skills: {} }, gains: { week: { xp: 1_000_000 } } },
  ],
  hardcorePlayers: [],
  lookUp: vi.fn().mockResolvedValue([]),
}
vi.mock('@/stores/players', () => ({ usePlayersStore: () => store }))

beforeEach(() => localStorage.clear())

describe('the recent players list', () => {
  it('carries the Claimed mark, so a claimed player looks the same here as in the search results', async () => {
    const { recordRecent, useRecentPlayers } = await import('@/composables/useRecentPlayers')
    recordRecent({ username: 'Spooky', displayName: 'Spooky', mode: 'main' })
    recordRecent({ username: 'Sealbeater', displayName: 'Sealbeater', mode: 'main' })
    const rows = useRecentPlayers().options.value
    expect(rows.map((r) => [r.username, r.claimed])).toEqual([['Sealbeater', true], ['Spooky', false]])
  })
})
