// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'

const route = { name: 'discover', params: {}, query: {} }
const account = { claimed: [] }
const players = {}
const themes = vi.fn(async (name) => {
  const found = players[name.toLowerCase()]
  if (!found) throw new Error('not tracked')
  return found
})
// The limit on how many banners show has its own test; here every banner may.
vi.mock('@/composables/noticeLimit', () => ({ isRecent: () => true }))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { themes: (name) => themes(name) } }))
vi.mock('@/composables/useAuth', async () => {
  const { computed, ref } = await import('vue')
  return { useAuth: () => ({ profiles: ref(account.claimed), selectedProfile: computed(() => account.claimed[0] || null) }), authReady: () => Promise.resolve() }
})

const player = (name, { capes = [], claimed = false, theme = null } = {}) => ({
  name, claimed, theme,
  unlocked: ['midnight', 'plum', 'stone', ...capes.map((c) => `skill99:${c}`)],
  facts: { skills: Object.fromEntries(capes.map((c, i) => [c, { level: 99, xp: 14_000_000 + i }])) },
})

// The note remembers what was seen as soon as it loads, so each test starts from a fresh copy of it.
async function open({ name = 'discover', username = 'Lynx', me, seen, twinSeen, claimed = [], now = '2026-12-04T12:00:00Z' } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(now))
  vi.resetModules()
  localStorage.clear()
  if (me) localStorage.setItem('tickgains:me', JSON.stringify(me))
  if (seen) localStorage.setItem('tickgains:notice-seen', seen)
  if (twinSeen) localStorage.setItem('tickgains:twin-notice-seen', twinSeen)
  account.claimed = claimed.map((u) => ({ username: u }))
  Object.assign(route, { name, params: name === 'playerDetail' ? { username } : {}, query: {} })
  const FeatureNotice = (await import('../../src/components/FeatureNotice.vue')).default
  const w = mount(FeatureNotice, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}
const linkOf = (w) => w.findComponent(RouterLinkStub).props('to')

describe('the note about profile themes', () => {
  beforeEach(() => {
    localStorage.clear()
    themes.mockClear()
    for (const k of Object.keys(players)) delete players[k]
    players.lynx = player('Lynx', { capes: ['Mining', 'Cooking'] })
    players.zezima = player('Zezima', { capes: ['Magic'] })
    players.mine = player('Mine', { claimed: true, capes: ['Agility', 'Attack', 'Fishing', 'Slayer'] })
    players.dressed = player('Dressed', { claimed: true, theme: 'plum' })
    players.taken = player('Taken', { claimed: true, capes: ['Hunter'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts the capes of the visitor’s own claimed profile and opens the themes there', async () => {
    const w = await open({ claimed: ['Mine'], me: 'Zezima' })
    expect(w.text()).toContain("You've unlocked 4 skill capes")
    expect(linkOf(w)).toEqual({ name: 'playerDetail', params: { username: 'Mine' }, query: { themes: '1' } })
    expect(w.findAll('.whatsnew-art img')).toHaveLength(3)
    // The most trained cape is the middle one, the only one shown on a phone.
    expect(w.findAll('.whatsnew-art img')[1].attributes('src')).toContain('Slayer_cape.png')
  })

  it('says nothing to an owner who already wears a theme, and does not ask again', async () => {
    const w = await open({ claimed: ['Dressed'] })
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:notice-seen')).toBe('themes-2026-12')
  })

  it('invites a visitor with the numbers of the unclaimed profile being looked at, or the name saved here', async () => {
    const looking = await open({ name: 'playerDetail', me: 'Zezima' })
    expect(looking.text()).toContain('Wear your skill cape on your profile')
    expect(looking.text()).toContain('Lynx has earned 2 skill capes.')
    expect(linkOf(looking)).toEqual({ name: 'playerDetail', params: { username: 'Lynx' }, query: { themes: '1' } })
    const elsewhere = await open({ me: 'Zezima' })
    expect(elsewhere.text()).toContain('Zezima has earned 1 skill cape.')
    // Someone else's claimed profile cannot be tried on, so the saved name is used.
    const taken = await open({ name: 'playerDetail', username: 'Taken', me: 'Zezima' })
    expect(taken.text()).toContain('Zezima has earned 1 skill cape.')
  })

  it('waits for the OSRS Twins note, then shows once that has been seen', async () => {
    // Once Twins is out (from 17 December) its note comes first.
    expect((await open({ me: 'Zezima', now: '2026-12-18T12:00:00Z' })).find('aside').exists()).toBe(false)
    expect((await open({ me: 'Zezima', now: '2026-12-18T12:00:00Z', twinSeen: 'twins-2026-12' })).find('aside').exists()).toBe(true)
  })

  it('says where to look when there is no one to count for', async () => {
    for (const w of [await open(), await open({ me: 'Nobody' })]) {
      expect(w.findComponent(RouterLinkStub).exists()).toBe(false)
      expect(w.text()).toContain('Open any unclaimed player and press Theme.')
    }
  })

  it('is gone for good once closed', async () => {
    const w = await open()
    await w.find('button[aria-label="Dismiss"]').trigger('click')
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:notice-seen')).toBe('themes-2026-12')
    expect((await open({ seen: 'themes-2026-12' })).find('aside').exists()).toBe(false)
  })

  it('stays off sign-in, Wrapped and admin pages, and stops after its end date, without asking for anything', async () => {
    for (const name of ['login', 'wrapped', 'adminStats']) expect((await open({ name, me: 'Zezima' })).find('aside').exists()).toBe(false)
    expect((await open({ me: 'Zezima', now: '2027-01-09T12:00:00Z' })).find('aside').exists()).toBe(false)
    expect(themes).not.toHaveBeenCalled()
  })
})
