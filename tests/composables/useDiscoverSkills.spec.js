import { describe, it, expect, vi } from 'vitest'
import { ref } from 'vue'

vi.mock('@/api/players', () => ({ playersApi: { discoverSkill: vi.fn(async (skill) => ({ skill, players: {} })) } }))
import { playersApi } from '@/api/players'
import { useDiscoverSkills } from '@/composables/useDiscoverSkills'

describe('useDiscoverSkills seed', () => {
  it('a skill that came with the page needs no request of its own', async () => {
    const data = ref({ players: [{ id: 1, overallXp: 5 }] })
    const { players, ready, need, seed } = useDiscoverSkills(data)
    expect(ready('Mining')).toBe(false)
    seed({ skill: 'Mining', players: { 1: [50, 101333, 0, 0, 900, 900] } })
    expect(ready('Mining')).toBe(true)
    await need('Mining')
    expect(playersApi.discoverSkill).not.toHaveBeenCalled()
    expect(players.value[0].skillLevels.Mining).toEqual({ level: 50, xp: 101333 })
    expect(players.value[0].skillGains.week.Mining).toBe(900)
  })

  it('ignores nothing-to-seed', () => {
    const { ready, seed } = useDiscoverSkills(ref({ players: [{ id: 1 }] }))
    seed(undefined)
    expect(ready('Mining')).toBe(false)
  })
})
