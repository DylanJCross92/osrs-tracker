import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ProfileActivities from '../../src/components/profile/ProfileActivities.vue'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn() } }))

const open = () => mount(ProfileActivities, { props: { playerId: 5, displayName: 'Zezima', checkedAt: 'a' } })
const data = {
  since: '2020-01-01T00:00:00Z',
  changedAt: '2020-01-02T00:00:00Z',
  items: [
    { name: 'Zulrah', score: 1200, rank: 950, gains: { day: 0, week: 12, month: 40 } },
    { name: 'Clue Scrolls (hard)', score: 30, rank: null, gains: { day: 0, week: null, month: null } },
  ],
}

describe('ProfileActivities', () => {
  beforeEach(() => {
    playersApi.activities.mockReset()
    localStorage.clear()
  })

  it('shows scores, ranks and gains by section', async () => {
    playersApi.activities.mockResolvedValue(data)
    const w = open()
    await flushPromises()
    expect(w.text()).toContain('Bosses1,200 kills, +12 in the last 7 days')
    expect(w.text()).toContain('Rank 950')
    expect(w.text()).toContain('Hard clues')
    expect(w.text()).toContain('New')
    expect(w.text()).not.toContain('started saving')
  })

  it('reads them again after the player is checked', async () => {
    playersApi.activities.mockResolvedValue(data)
    const w = open()
    await flushPromises()
    await w.setProps({ checkedAt: 'b' })
    expect(playersApi.activities).toHaveBeenCalledTimes(2)
  })

  it('says when nothing has been saved yet', async () => {
    playersApi.activities.mockResolvedValue({ since: null, changedAt: null, items: [] })
    const w = open()
    await flushPromises()
    expect(w.text()).toContain("haven't been saved for Zezima yet")
  })
})
