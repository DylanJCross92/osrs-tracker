// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const request = vi.fn()
const list = vi.fn()
vi.mock('@/api/friends', () => ({ friendsApi: { request: (...a) => request(...a), list: (...a) => list(...a) } }))
const toast = vi.fn()
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: toast }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } }, profiles: ref([]), selectedProfile: ref({ username: 'dylan' }) }) }))

import { ApiError } from '@/api/client'
import { resetFriends, useFriendRequest } from '@/composables/useFriends'

const full = (outgoing = []) => ({ me: { username: 'dylan' }, requests: { incoming: [], outgoing }, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })

describe('asking a claimed player to be friends from their profile', () => {
  beforeEach(() => {
    resetFriends()
    request.mockReset()
    toast.mockReset()
  })

  it('sends the request as the profile being used and then shows it as waiting', async () => {
    const { pending, send } = useFriendRequest()
    expect(pending('Mira')).toBe(false)
    request.mockResolvedValue({ status: 'sent', name: 'Mira', list: full([{ id: 1, username: 'mira', displayName: 'Mira' }]) })
    expect(await send('mira')).toBe('sent')
    expect(request).toHaveBeenCalledWith('mira', 'dylan')
    expect(toast).toHaveBeenCalledWith('Friend request sent to Mira.')
    expect(pending('MIRA')).toBe(true)
    expect(pending('someone')).toBe(false)
  })

  it('says why it could not send, and answers null', async () => {
    const { send } = useFriendRequest()
    request.mockRejectedValue(new ApiError('Claim your profile first. Friends see who the request is from.', 403))
    expect(await send('mira')).toBeNull()
    expect(toast).toHaveBeenCalledWith('Claim your profile first. Friends see who the request is from.')
  })

  it('treats a request they had already sent you as becoming friends', async () => {
    const { send } = useFriendRequest()
    request.mockResolvedValue({ status: 'accepted', name: 'Mira', list: full() })
    await send('mira')
    expect(toast).toHaveBeenCalledWith('You and Mira are now friends.')
  })
})
