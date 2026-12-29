// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import ClanView from '@/views/ClanView.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { get: vi.fn(), pageUrl: (s) => `https://x/clans/${s}` } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const member = (name, extra = {}) => ({ username: name, displayName: name, role: 'member', verified: false, isOwner: false, overallLevel: 2000, overallXp: 1, weekGain: 0, ...extra })
const clanWith = (members) => ({
  clan: { slug: 'c', name: 'Test clan', description: '', createdAt: '2026-12-22T00:00:00Z', official: false, acceptingRequests: true },
  members, competitions: [], requests: [], viewer: { role: null, canManage: false, canInvite: false, inviteToken: null },
})

async function open(members) {
  clansApi.get.mockResolvedValue(clanWith(members))
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/clans/:slug', name: 'clan', component: ClanView }, { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: ClanView }, { path: '/clans/:slug/start', name: 'clanStart', component: { template: '<i />' } }, { path: '/clans', name: 'clans', component: { template: '<i />' } }, { path: '/player/:username', name: 'playerDetail', component: { template: '<i />' } }] })
  router.push('/clans/c?tab=members')
  await router.isReady()
  const w = mount(ClanView, { global: { plugins: [createPinia(), router], stubs: { ThemedAvatar: true, OverallLevel: true, CopyButton: true, ClanJoinModal: true } } })
  await flushPromises()
  return w
}

describe('who runs a clan', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('names the owner and the moderators under the clan name, and tags them in the member list', async () => {
    const w = await open([member('Bweads'), member('Kingkillshot', { role: 'mod' }), member('Zed', { role: 'mod' }), member('Boss', { isOwner: true, verified: true })])
    const staff = w.findAll('.cd-staff').map((s) => s.text())
    expect(staff).toEqual(['Owner Boss', 'Moderators Kingkillshot, Zed'])
    const chips = w.findAll('.clan-member').map((r) => (r.find('.clan-chip').exists() ? r.find('.clan-chip').text() : null))
    expect(chips).toEqual([null, 'Mod', 'Mod', 'Owner'])
  })

  it('says Moderator for one, and leaves the line out when there are none or the owner has no profile in the clan', async () => {
    const one = await open([member('A'), member('B', { role: 'mod' })])
    expect(one.findAll('.cd-staff').map((s) => s.text())).toEqual(['Moderator B'])
    const none = await open([member('A')])
    expect(none.findAll('.cd-staff')).toHaveLength(0)
  })

  it('shows an owner who is also a moderator once, as the owner', async () => {
    const w = await open([member('Boss', { isOwner: true, role: 'mod' })])
    expect(w.findAll('.cd-staff').map((s) => s.text())).toEqual(['Owner Boss'])
    expect(w.find('.clan-member .clan-chip').text()).toBe('Owner')
  })

  it('tucks a big staff behind a button that lists them when opened', async () => {
    const mods = ['M1', 'M2', 'M3', 'M4', 'M5'].map((n) => member(n, { role: 'mod' }))
    const w = await open([member('Boss', { isOwner: true }), ...mods])
    expect(w.find('.cd-meta').text()).toContain('Moderators 5')
    expect(w.find('.cd-meta').text()).not.toContain('M1')
    expect(w.find('#cd-mods').exists()).toBe(false)
    await w.find('.cd-mods-toggle').trigger('click')
    expect(w.find('.cd-mods-toggle').attributes('aria-expanded')).toBe('true')
    expect(w.findAll('#cd-mods a').map((a) => a.text())).toEqual(['M1', 'M2', 'M3', 'M4', 'M5'])
  })

  it('names three moderators in the header, and four or more behind the button', async () => {
    const three = await open(['A', 'B', 'C'].map((n) => member(n, { role: 'mod' })))
    expect(three.find('.cd-mods-toggle').exists()).toBe(false)
    const four = await open(['A', 'B', 'C', 'D'].map((n) => member(n, { role: 'mod' })))
    expect(four.find('.cd-mods-toggle').exists()).toBe(true)
  })
})
