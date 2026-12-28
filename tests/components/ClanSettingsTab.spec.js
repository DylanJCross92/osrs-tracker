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
  const w = mount(ClanView, { global: { plugins: [createPinia(), router], stubs: { ThemedAvatar: true, OverallLevel: true, CopyButton: true, ClanInviteModal: true, ClanAskToJoin: true, ClanImportProgress: true, ClanDiscordSettings: true } } })
  await flushPromises()
  return w
}

describe('clan settings tab', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('keeps invite and owner tools off the overview and on a Settings tab for the owner', async () => {
    const owner = { role: 'owner', canManage: true, canInvite: true, inviteToken: 'tok' }
    const w = await open(clanFor(owner, { discord: { connected: false } }))
    expect(w.find('.clan-side').exists()).toBe(false)
    expect(w.findAll('.cbn-actions .btn')).toHaveLength(2) // Clan Wrapped, and Invite people or Copy page link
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

  it('gives a plain member an Invite tab without the owner tools', async () => {
    const w = await open(clanFor({ role: 'member', canManage: false, canInvite: true, inviteToken: 'tok' }), '?tab=settings')
    expect(w.findAll('.cbn-tab').at(-1).text()).toBe('Invite')
    expect(w.find('.clan-invite-card').exists()).toBe(true)
    expect(w.find('.clan-danger').exists()).toBe(false)
  })

  it('shows visitors the join box in the side column and no settings tab', async () => {
    const w = await open(clanFor({ role: null, canManage: false, canInvite: false, inviteToken: null }), '?tab=settings')
    expect(w.find('.clan-side #join').exists()).toBe(true)
    expect(w.findAll('.cbn-actions .btn')).toHaveLength(2) // Clan Wrapped, and Invite people or Copy page link
    expect(w.findAll('.cbn-tab').map((t) => t.text())).not.toContain('Settings')
    expect(w.find('.clan-invite-card').exists()).toBe(false)
  })
})
