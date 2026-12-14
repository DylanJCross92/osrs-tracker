// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { computed, ref } from 'vue'

// The bell's number stays close to live while someone is signed in and looking.
const refreshNotifications = vi.fn()
const refreshOpenClaims = vi.fn()
vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'home', path: '/', fullPath: '/', params: {}, query: {} }), useRouter: () => ({ replace: vi.fn() }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/api/profilePage', () => ({ profilePageApi: { avatarUrl: () => '' } }))
vi.mock('@/composables/useAuth', () => ({
  chooseProfile: vi.fn(),
  logOut: vi.fn(),
  refreshNotifications: (...args) => refreshNotifications(...args),
  refreshOpenClaims: () => refreshOpenClaims(),
  refreshProfiles: vi.fn(),
  useAuth: () => ({
    user: ref({ email: 'a@b.test' }),
    ready: ref(true),
    loggedIn: ref(true),
    isAdmin: ref(false),
    profiles: ref([]),
    selectedProfile: ref(null),
    defaultProfileChoice: computed(() => null),
    notifications: ref({ items: [], unread: 0, total: 0 }),
  }),
}))

import AccountMenu from '../../src/components/AccountMenu.vue'

const mountMenu = () => mount(AccountMenu, { global: { stubs: { RouterLink: RouterLinkStub, NotificationBell: true, PlayerAvatar: true } } })
let hidden = false

describe('checking for notifications', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    refreshNotifications.mockReset()
    refreshOpenClaims.mockReset()
    hidden = false
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => (hidden ? 'hidden' : 'visible'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('asks every 15 seconds, and for claims once a minute', () => {
    const w = mountMenu()
    vi.advanceTimersByTime(60_000)
    expect(refreshNotifications).toHaveBeenCalledTimes(4)
    expect(refreshOpenClaims).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('asks as soon as the window is clicked back into, but not twice in a rush', () => {
    const w = mountMenu()
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('focus'))
    expect(refreshNotifications).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('asks only once a minute while out of view, as a background check, for the number in the tab title', () => {
    const w = mountMenu()
    hidden = true
    vi.advanceTimersByTime(59_000)
    window.dispatchEvent(new Event('focus'))
    expect(refreshNotifications).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1_000)
    expect(refreshNotifications).toHaveBeenCalledTimes(1)
    expect(refreshNotifications).toHaveBeenCalledWith({ background: true })
    expect(refreshOpenClaims).not.toHaveBeenCalled()
    w.unmount()
  })

  it('leaves the server alone once it is gone', () => {
    const w = mountMenu()
    w.unmount()
    vi.advanceTimersByTime(60_000)
    hidden = true
    vi.advanceTimersByTime(60_000)
    expect(refreshNotifications).not.toHaveBeenCalled()
  })
})
