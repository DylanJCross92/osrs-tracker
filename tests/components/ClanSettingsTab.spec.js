// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanView from '@/views/ClanView.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { get: vi.fn(), pageUrl: (s) => `https://x/clans/${s}`, inviteImageUrl: () => 'x.png', inviteUrl: () => 'https://x/join/t', importProgress: vi.fn().mockResolvedValue(null) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const clanFor = (viewer, extra = {}) => ({
  clan: { slug: 'c', name: 'Test clan', description: '', createdAt: '2026-12-22T00:00:00Z', official: false, acceptingRequests: true },
  members: [], competitions: [], requests: [], discord: null, viewer, ...extra,
})

async function open(data, query = '') {
  clansApi.get.mockResolvedValue(data)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/clans/:slug', name: 'clan', component: ClanView }, { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: ClanView }, { path: '/clans/:slug/start', name: 'clanStart', component: { template: '<i />' } }, { path: '/clans', name: 'clans', component: { template: '<i />' } }, { path: '/player/:username', name: 'playerDetail', component: { template: '<i />' } }] })
  router.push(`/clans/c${query}`)
  await router.isReady()
  const w = mount(ClanView, { global: { plugins: [createPinia(), router], stubs: { ThemedAvatar: true, OverallLevel: true, CopyButton: true, ClanInviteModal: true, ClanJoinModal: true, ClanImportProgress: true, ClanDiscordSettings: true, ClanAddMemberModal: { name: 'ClanAddMemberModal', template: '<div class="cam" />' } } } })
  await flushPromises()
  return w
}

describe('clan settings tab', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('keeps invite and owner tools off the overview and on a Settings tab for the owner', async () => {
    const owner = { role: 'owner', canManage: true, canInvite: true, inviteToken: 'tok' }
    const w = await open(clanFor(owner, { discord: { connected: false } }))
    expect(w.find('.clan-side').exists()).toBe(false)
    expect(w.findAll('.cbn-actions .btn')).toHaveLength(2) // Clan Wrapped, and Invite people or Share
    await w.find('.cbn-invite').trigger('click')
    expect(w.findComponent({ name: 'ClanInviteModal' }).exists()).toBe(true)
    expect(w.find('.clan-invite-card').exists()).toBe(false)
    expect(w.find('.clan-danger').exists()).toBe(false)
    const tabs = w.findAll('.cbn-tab').map((t) => t.text())
    expect(tabs[tabs.length - 1]).toBe('Settings')
    await w.findAll('.cbn-tab').at(-1).trigger('click')
    expect(w.find('.clan-invite-card').exists()).toBe(true)
    expect(w.find('.clan-danger').exists()).toBe(true)
    expect(w.findComponent({ name: 'ClanDiscordSettings' }).exists()).toBe(true)
  })

  it('shares the clan page: the phone share sheet where there is one, otherwise it copies the link and says so', async () => {
    const w = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }))
    const share = w.findComponent({ name: 'CopyButton' }).props('action')
    const original = { share: navigator.share, clipboard: navigator.clipboard }
    navigator.share = vi.fn().mockResolvedValue()
    expect(await share()).toBe(false) // the sheet is the answer, nothing to celebrate
    expect(navigator.share).toHaveBeenCalledWith({ title: 'Test clan', text: 'Test clan on TickGains', url: 'https://x/clans/c' })
    navigator.share = undefined
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    expect(await share()).toBe(true)
    expect(writeText).toHaveBeenCalledWith('https://x/clans/c')
    navigator.share = original.share
    Object.defineProperty(navigator, 'clipboard', { value: original.clipboard, configurable: true })
  })

  it('shows only the Owner and Deputy owner ranks, not the clan\'s other rank names', async () => {
    const m = (username, extra) => ({ username, displayName: username, role: 'member', overallXp: 1, overallLevel: 1500, weekGain: 0, ...extra })
    const w = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }, { members: [
      m('boss', { role: 'owner', isOwner: true, rankTitle: 'Owner' }),
      m('deputy', { rankTitle: 'Deputy owner' }),
      m('zam', { rankTitle: 'Zamorakian' }),
      m('cat', { rankTitle: 'Hellcat' }),
    ] }), '?tab=members')
    const chips = w.findAll('.clan-members .clan-chip').map((c) => c.text())
    expect(chips).toEqual(['Owner', 'Deputy owner'])
  })

  it('adds a member from a button that opens a window, so the Members tab has one search box', async () => {
    const owner = { role: 'owner', canManage: true, canInvite: true, inviteToken: 'tok' }
    const w = await open(clanFor(owner, { discord: { connected: false } }), '?tab=members')
    expect(w.findComponent({ name: 'ClanAddMemberModal' }).exists()).toBe(false)
    const btn = w.find('.chx-add-btn')
    expect(btn.text()).toBe('+ Add member')
    await btn.trigger('click')
    expect(w.findComponent({ name: 'ClanAddMemberModal' }).exists()).toBe(true)
    w.findComponent({ name: 'ClanAddMemberModal' }).vm.$emit('close')
    await flushPromises()
    expect(w.findComponent({ name: 'ClanAddMemberModal' }).exists()).toBe(false)
    const visitor = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }), '?tab=members')
    expect(visitor.find('.chx-add-btn').exists()).toBe(false)
  })

  it('opens on what the clan has done: its totals as big numbers, with the activity beside who is on top', async () => {
    const data = clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null })
    data.members = [
      { username: 'boss', displayName: 'Boss', role: 'owner', isOwner: true, overallXp: 2_000_000_000, overallLevel: 2277, weekGain: 5 },
      { username: 'zed', displayName: 'Zed', role: 'member', overallXp: 500_000_000, overallLevel: 2000, weekGain: 0 },
    ]
    const w = await open(data)
    const text = w.find('.chx-glance').text()
    expect(text).toContain('Total XP')
    expect(text).toContain('2.5B')
    expect(text).toContain('4,277')
    expect(text).toContain('Maxed members')
    expect(w.findComponent({ name: 'ClanActivity' }).props('compact')).toBe(true)
  })

  it('gives owners and moderators a Requests tab with the people waiting, and a line about them on the other tabs', async () => {
    const req = (n) => ({ username: n, displayName: n, requestedAt: '2026-12-28T00:00:00Z', overallLevel: 1500, checks: null })
    const owner = { role: 'owner', canManage: true, canInvite: true, inviteToken: 'tok' }
    const w = await open(clanFor(owner, { discord: { connected: false }, requests: [req('Lyrlc'), req('Zed')] }))
    expect(w.findAll('.cbn-tab').map((t) => t.text())).toContain('Requests2')
    expect(w.find('.chx-waiting').text()).toContain('2 people are waiting to join.')
    expect(w.find('.clan-req').exists()).toBe(false)
    await w.find('.chx-waiting .btn-text').trigger('click')
    expect(w.findAll('.clan-req')).toHaveLength(2)
    expect(w.find('.chx-waiting').exists()).toBe(false)
  })

  it('highlights the person a notification names, on the Requests tab', async () => {
    const req = (n) => ({ username: n, displayName: n, requestedAt: '2026-12-28T00:00:00Z', overallLevel: 1500, checks: null })
    const w = await open(clanFor({ role: 'owner', canManage: true, canInvite: true, inviteToken: 'tok' }, { discord: { connected: false }, requests: [req('Lyrlc'), req('Zed')] }), '?tab=requests&request=lyrlc')
    const rows = w.findAll('.clan-req')
    expect(rows.map((r) => r.classes('is-focus'))).toEqual([true, false])
  })

  it('opens the Requests tab from a link to ?tab=requests, and shows an empty note when nobody waits', async () => {
    const w = await open(clanFor({ role: 'mod', canManage: true, canInvite: true, inviteToken: 'tok' }), '?tab=requests')
    expect(w.find('.dash-empty').text()).toContain('Nobody is waiting to join')
    const visitor = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }), '?tab=requests')
    expect(visitor.findAll('.cbn-tab').map((t) => t.text())).not.toContain('Requests')
    expect(visitor.find('.clan-requests').exists()).toBe(false)
  })

  it('offers no join button to a member, nor when the clan is not taking requests', async () => {
    const member = await open(clanFor({ role: 'member', canManage: false, canInvite: true, inviteToken: 'tok' }))
    expect(member.find('.chx-join').exists()).toBe(false)
    const closed = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }, { clan: { slug: 'c', name: 'Test clan', description: '', createdAt: '2026-12-22T00:00:00Z', official: false, acceptingRequests: false } }))
    expect(closed.find('.chx-join').exists()).toBe(false)
    expect(closed.find('.chx-closed').text()).toContain('not taking new join requests')
  })

  it('opens the join dialog at once for a link ending in #join', async () => {
    clansApi.get.mockResolvedValue(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }))
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/clans/:slug', name: 'clan', component: ClanView }, { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: ClanView }, { path: '/clans', name: 'clans', component: { template: '<i />' } }] })
    router.push('/clans/c#join')
    await router.isReady()
    const w = mount(ClanView, { global: { plugins: [createPinia(), router], stubs: { ThemedAvatar: true, OverallLevel: true, CopyButton: true, ClanJoinModal: true, ClanImportProgress: true } } })
    await flushPromises()
    expect(w.findComponent({ name: 'ClanJoinModal' }).exists()).toBe(true)
  })

  it('gives a plain member an Invite tab without the owner tools', async () => {
    const w = await open(clanFor({ role: 'member', canManage: false, canInvite: true, inviteToken: 'tok' }), '?tab=settings')
    expect(w.findAll('.cbn-tab').at(-1).text()).toBe('Invite')
    expect(w.find('.clan-invite-card').exists()).toBe(true)
    expect(w.find('.clan-danger').exists()).toBe(false)
  })

  it('gives visitors a button that opens the join dialog, in place of a join box beside the page, and no settings tab', async () => {
    const w = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }), '?tab=settings')
    expect(w.find('.clan-side').exists()).toBe(false)
    expect(w.findAll('.cbn-actions .btn')).toHaveLength(3) // Ask to join, Clan Wrapped, Share
    expect(w.findComponent({ name: 'ClanJoinModal' }).exists()).toBe(false)
    await w.find('.chx-join').trigger('click')
    expect(w.findComponent({ name: 'ClanJoinModal' }).exists()).toBe(true)
    expect(w.findAll('.cbn-tab').map((t) => t.text())).not.toContain('Settings')
    expect(w.find('.clan-invite-card').exists()).toBe(false)
  })
})
