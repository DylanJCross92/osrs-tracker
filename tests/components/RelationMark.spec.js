// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'

const list = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { list: (...a) => list(...a) } }))
const profiles = ref([{ username: 'dylan' }])
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, profiles, selectedProfile: ref(null) }) }))

import RelationMark from '@/components/RelationMark.vue'
import { resetFriends } from '@/composables/useFriends'
import { useRivals } from '@/composables/useRivals'

const friends = { me: { username: 'dylan' }, requests: { incoming: [], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: [{ username: 'mira', displayName: 'Mira', weekGain: 0 }] }
const mark = async (name) => {
  const w = mount(RelationMark, { props: { name } })
  await flushPromises()
  return w
}

describe('the relation mark beside a player name', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    list.mockResolvedValue(friends)
    for (const n of [...useRivals().rivals.value]) useRivals().removeRival(n)
  })

  it('shows two people for a friend, an eye for a player you follow, and nothing for anyone else', async () => {
    useRivals().addRival('Zezima')
    const friend = await mark('Mira')
    expect(friend.find('.is-relation').classes()).toContain('is-friend')
    expect(friend.attributes('data-tip')).toBe('Friend')
    expect(friend.find('svg circle').exists()).toBe(true)
    const watched = await mark('zezima')
    expect(watched.find('.is-relation').classes()).toContain('is-following')
    expect(watched.attributes('data-tip')).toBe('You follow this player')
    expect((await mark('Stranger')).find('.is-relation').exists()).toBe(false)
    expect((await mark('')).find('.is-relation').exists()).toBe(false)
  })

  it('is the friend icon when the player is both a friend and followed', async () => {
    useRivals().addRival('Mira')
    expect((await mark('Mira')).find('.is-relation').classes()).toEqual(expect.arrayContaining(['is-friend']))
  })

  it('reads the friends once for all the marks', async () => {
    await mark('a')
    await mark('b')
    await mark('c')
    expect(list).toHaveBeenCalledTimes(1)
  })
})
