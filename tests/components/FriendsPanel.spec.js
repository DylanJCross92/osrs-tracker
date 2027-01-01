// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const list = vi.fn()
const unlink = vi.fn()
const request = vi.fn()
const accept = vi.fn()
const decline = vi.fn()
const cancel = vi.fn()
vi.mock('@/api/friends', () => ({
  friendsApi: { list: (...a) => list(...a), unlink: (...a) => unlink(...a), request: (...a) => request(...a), accept: (...a) => accept(...a), decline: (...a) => decline(...a), cancel: (...a) => cancel(...a) },
}))
const search = vi.fn(async () => [])
vi.mock('@/api/players', () => ({ playersApi: { search: (...a) => search(...a) } }))
const { removeRival } = vi.hoisted(() => ({ removeRival: vi.fn() }))
vi.mock('@/composables/useRivals', () => ({ useRivals: () => ({ removeRival, me: { value: '' }, rivals: { value: [] }, isMe: () => false, isRival: () => false }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ user: { value: { id: 7 } } }) }))

import FriendsPanel from '@/components/friends/FriendsPanel.vue'
import { resetFriends } from '@/composables/useFriends'

// The shared name box is stubbed: it is tested on its own, here only what the Friends tab does with it.
const NameBox = { props: ['username', 'suggestions'], emits: ['update:username', 'submit', 'pick'], template: '<form class="ppb-stub" @submit.prevent="$emit(\'submit\')"><input :value="username" @input="$emit(\'update:username\', $event.target.value)" /><ul class="sg"><li v-for="s in suggestions" :key="s.username" class="sg-row" @click="$emit(\'pick\', s)">{{ s.displayName }}</li></ul><slot name="hint" /></form>' }
const stubs = { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, PlayerAvatar: true, ShareIcon: true, PlannerPlayerBox: NameBox }
const full = () => ({
  me: { username: 'dylan', displayName: 'Dylan', mode: 'main' },
  requests: { incoming: [], outgoing: [] },
  invited: { total: 3, waiting: 1, joined: [{ username: 'mira', displayName: 'Mira', at: '2026-12-31', linked: true }, { username: 'quiet', displayName: 'Quiet', at: '2026-12-30', linked: false }] },
  friends: [
    { username: 'mira', displayName: 'Mira', mode: 'main', overallLevel: 1800, weekGain: 3_400_000 },
    { username: 'quiet', displayName: 'Quiet', mode: 'main', overallLevel: 1200, weekGain: 0 },
  ],
})
const mountIt = async () => {
  const w = mount(FriendsPanel, { global: { stubs } })
  await flushPromises()
  return w
}

describe('the Friends window', () => {
  beforeEach(() => {
    resetFriends()
    list.mockReset()
    unlink.mockReset()
    removeRival.mockReset()
    request.mockReset()
    accept.mockReset()
    decline.mockReset()
    cancel.mockReset()
  })

  it('shows a skeleton while loading', () => {
    list.mockReturnValue(new Promise(() => {}))
    const w = mount(FriendsPanel, { global: { stubs } })
    expect(w.find('.dash-sk').exists()).toBe(true)
    expect(w.find('.frn-list').exists()).toBe(false)
  })

  it('shows the invite link and a plain ranked list of friends with their week', async () => {
    list.mockResolvedValue(full())
    const w = await mountIt()
    expect(w.find('.frn-url').text()).toBe(`${window.location.origin}/invite/dylan`)
    const rows = w.findAll('.frn-row')
    expect(rows.map((r) => r.find('.frn-name').text())).toEqual(['Mira', 'Quiet'])
    expect(rows[0].find('.frn-xp').text()).toBe('+3.4M XP')
    expect(rows[1].find('.frn-xp').text()).toBe('No gains yet')
    // Those who joined are already in the list: there is no second list of them.
    expect(w.find('.frn-joined').exists()).toBe(false)
    expect(w.text()).toContain('1 friend has signed up and not claimed yet')
    expect(w.html()).not.toMatch(/\S+@\S+/)
    expect(w.find('.frn-compare').text()).toContain('Compare skills with your friends')
  })

  it('has nothing to compare until there is a friend', async () => {
    list.mockResolvedValue({ ...full(), friends: [] })
    const w = await mountIt()
    expect(w.find('.frn-compare').exists()).toBe(false)
  })

  it('asks someone with no claimed profile to claim one, with no link to copy', async () => {
    list.mockResolvedValue({ me: null, requests: { incoming: [], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
    const w = await mountIt()
    expect(w.find('.frn-url').exists()).toBe(false)
    expect(w.text()).toContain('Claim your profile first')
    expect(w.text()).toContain('No friends yet')
  })

  it('unfriending removes them from the list and leaves follows alone', async () => {
    list.mockResolvedValue(full())
    unlink.mockResolvedValue({ ...full(), friends: [full().friends[1]] })
    const w = await mountIt()
    await w.find('.frn-unfriend').trigger('click')
    await flushPromises()
    expect(unlink).toHaveBeenCalledWith('mira', '')
    expect(removeRival).not.toHaveBeenCalled()
    expect(w.findAll('.frn-row')).toHaveLength(1)
  })

  it('says so, with a way to try again, when the list cannot be loaded', async () => {
    list.mockRejectedValueOnce(new Error('down'))
    const w = await mountIt()
    expect(w.text()).toContain('Could not load your friends')
    list.mockResolvedValueOnce(full())
    await w.find('.acc-empty button').trigger('click')
    await flushPromises()
    expect(w.find('.frn-list').exists()).toBe(true)
  })

  const send = async (w, name) => {
    await w.find('.ppb-stub input').setValue(name)
    await w.find('.ppb-stub').trigger('submit')
    await flushPromises()
  }

  it('sends a friend request from the name box and says it went', async () => {
    list.mockResolvedValue(full())
    request.mockResolvedValue({ status: 'sent', name: 'Mira', list: { ...full(), requests: { incoming: [], outgoing: [{ id: 4, username: 'mira', displayName: 'Mira', at: 'x' }] } } })
    const w = await mountIt()
    await send(w, 'Mira')
    expect(request).toHaveBeenCalledWith('Mira', '')
    expect(w.find('.frn-result').text()).toContain('Request sent to Mira')
    expect(w.text()).toContain('Sent')
    expect(w.text()).toContain('waiting')
  })

  it('asks for an invite instead when that profile has not been claimed, with the link to send', async () => {
    list.mockResolvedValue(full())
    request.mockResolvedValue({ status: 'unclaimed', name: 'Nobody', list: full() })
    const w = await mountIt()
    await send(w, 'Nobody')
    expect(w.find('.frn-result').text()).toContain('Nobody has not claimed a profile yet')
    expect(w.find('.frn-result').text()).toContain('invite link below')
    // The one set of copy buttons is under Your invite link, not repeated here.
    expect(w.find('.frn-result').find('button').exists()).toBe(false)
  })

  it('shows requests sent to you with Accept and Decline', async () => {
    const incoming = [{ id: 8, username: 'zed', displayName: 'Zed', at: 'x' }]
    list.mockResolvedValue({ ...full(), requests: { incoming, outgoing: [] } })
    accept.mockResolvedValue(full())
    decline.mockResolvedValue(full())
    const w = await mountIt()
    expect(w.find('.frn-reqs').text()).toContain('Zed')
    expect(w.find('#frn-req-h').text()).toBe('Requests')
    expect(w.find('.frn-reqs').text()).toContain('Accept')
    await w.find('.frn-reqs .btn-primary').trigger('click')
    await flushPromises()
    expect(accept).toHaveBeenCalledWith(8, '')
    expect(w.text()).not.toContain('Friend requests')
  })

  it('declines a request without adding anyone', async () => {
    list.mockResolvedValue({ ...full(), requests: { incoming: [{ id: 9, username: 'zed', displayName: 'Zed', at: 'x' }], outgoing: [] } })
    decline.mockResolvedValue(full())
    const w = await mountIt()
    await w.find('.frn-reqs .frn-unfriend').trigger('click')
    await flushPromises()
    expect(decline).toHaveBeenCalledWith(9, '')
    expect(accept).not.toHaveBeenCalled()
  })

  it('closes the suggestions after one is picked, and they do not come back when the box fills with the name', async () => {
    vi.useFakeTimers()
    try {
      list.mockResolvedValue(full())
      search.mockResolvedValue([{ username: 'mira', displayName: 'Mira' }])
      request.mockResolvedValue({ status: 'unclaimed', name: 'Mira', list: full() })
      const w = await mountIt()
      await w.find('.ppb-stub input').setValue('Mi')
      await vi.advanceTimersByTimeAsync(300)
      expect(w.findAll('.sg-row')).toHaveLength(1)
      await w.find('.sg-row').trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(600)
      expect(request).toHaveBeenCalledWith('Mira', '')
      expect(w.findAll('.sg-row')).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not reopen the suggestions when Enter is pressed while a search is still waiting', async () => {
    vi.useFakeTimers()
    try {
      list.mockResolvedValue(full())
      search.mockResolvedValue([{ username: 'mira', displayName: 'Mira' }])
      request.mockResolvedValue({ status: 'unclaimed', name: 'Mira', list: full() })
      const w = await mountIt()
      await w.find('.ppb-stub input').setValue('Mira')
      await w.find('.ppb-stub').trigger('submit')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(600)
      expect(w.findAll('.sg-row')).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
