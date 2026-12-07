// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { computed, ref } from 'vue'

// The account menu lists the account's profiles, the default one first, marks the selected one and switches on a click.
const profiles = ref([
  { username: 'first main', displayName: 'First Main' },
  { username: 'second alt', displayName: 'Second Alt' },
])
const selected = ref(profiles.value[1])
const chooseProfile = vi.fn(async (u) => (selected.value = profiles.value.find((p) => p.username === u)))
vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'home', fullPath: '/', params: {}, query: {} }), useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatarUrl: () => '' } }))
vi.mock('@/composables/useAuth', () => ({
  chooseProfile: (...a) => chooseProfile(...a),
  logOut: vi.fn(),
  refreshNotifications: vi.fn(),
  refreshOpenClaims: vi.fn(),
  refreshProfiles: vi.fn(),
  useAuth: () => ({
    user: ref({ email: 'a@b.test' }),
    ready: ref(true),
    loggedIn: ref(true),
    isAdmin: ref(false),
    profiles,
    selectedProfile: selected,
    defaultProfileChoice: computed(() => profiles.value[1]),
    notifications: ref({ items: [], unread: 0, total: 0 }),
  }),
}))

import AccountMenu from '../../src/components/AccountMenu.vue'

const mountMenu = () => mount(AccountMenu, { global: { stubs: { RouterLink: RouterLinkStub, NotificationBell: true, PlayerAvatar: true } } })

describe('AccountMenu profiles', () => {
  it('shows the profiles with the default first, and the selected one checked', async () => {
    const w = mountMenu()
    await w.find('.acct-avatar').trigger('click')
    await flushPromises()
    const rows = w.findAll('.acct-profile')
    expect(rows.map((r) => r.find('.acct-pname').text())).toEqual(['Second Alt', 'First Main'])
    expect(rows[0].text()).toContain('Default')
    expect(rows[0].attributes('aria-checked')).toBe('true')
    expect(rows[1].attributes('aria-checked')).toBe('false')
  })

  it('selects a profile when it is clicked', async () => {
    const w = mountMenu()
    await w.find('.acct-avatar').trigger('click')
    await w.findAll('.acct-profile')[1].trigger('click')
    expect(chooseProfile).toHaveBeenCalledWith('first main')
  })
})
