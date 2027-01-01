// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const list = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { list: (...a) => list(...a) } }))
const profiles = ref([{ username: 'dylan' }])
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, profiles, selectedProfile: ref(null) }) }))

import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import { resetFriends } from '@/composables/useFriends'

const stubs = { PlayerAvatar: true, OverallLevel: true, PlayerBadge: true, HardcoreTag: true }
const row = (username) => ({ username, displayName: username, overallLevel: 1500, overallXp: 1000, weekGain: 0, mode: 'main' })
const friends = { me: { username: 'dylan' }, requests: { incoming: [], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: [{ username: 'mira', displayName: 'Mira', weekGain: 0 }] }

describe('the friend icon in search results', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    profiles.value = [{ username: 'dylan' }]
  })

  it('marks a friend and nobody else', async () => {
    list.mockResolvedValue(friends)
    const a = mount(PlayerSuggestRow, { props: { player: row('mira') }, global: { stubs } })
    const b = mount(PlayerSuggestRow, { props: { player: row('stranger') }, global: { stubs } })
    await flushPromises()
    expect(a.find('.is-relation').classes()).toContain('is-friend')
    expect(a.find('.is-relation').attributes('data-tip')).toBe('Friend')
    expect(b.find('.is-relation').exists()).toBe(false)
  })

  it('reads the friends once for all the rows, not once per row', async () => {
    list.mockResolvedValue(friends)
    mount(PlayerSuggestRow, { props: { player: row('a') }, global: { stubs } })
    mount(PlayerSuggestRow, { props: { player: row('b') }, global: { stubs } })
    mount(PlayerSuggestRow, { props: { player: row('c') }, global: { stubs } })
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(1)
  })

  it('costs nothing for someone with no claimed profile (they have no friends)', async () => {
    profiles.value = []
    const w = mount(PlayerSuggestRow, { props: { player: row('mira') }, global: { stubs } })
    await flushPromises()
    expect(list).not.toHaveBeenCalled()
    expect(w.find('.is-relation').exists()).toBe(false)
  })

  it('does not ask again after a failed read', async () => {
    list.mockRejectedValue(new Error('down'))
    mount(PlayerSuggestRow, { props: { player: row('a') }, global: { stubs } })
    await flushPromises()
    mount(PlayerSuggestRow, { props: { player: row('b') }, global: { stubs } })
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(1)
  })
})
