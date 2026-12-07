import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

// Which of an account's profiles is selected on every page, and which one is opened on sign-in. Only the network is replaced.
const claims = vi.fn()
const account = { settings: {} }
const saved = vi.fn(async () => ({}))
vi.mock('@/api/claims', () => ({ claimsApi: { mine: (...a) => claims(...a) } }))
vi.mock('@/api/auth', () => ({
  authApi: {
    me: async () => ({ user: { id: 1, email: 'a@b.test', roles: [], settings: account.settings } }),
    login: async () => ({ user: { id: 1, email: 'a@b.test', roles: [], settings: account.settings } }),
    saveSettings: (...a) => saved(...a),
    logout: async () => ({}),
  },
}))
vi.mock('@/api/follows', () => ({ followsApi: { list: async () => ({ players: [] }), setAll: async () => ({ players: [] }) } }))
vi.mock('@/api/notifications', () => ({ notificationsApi: { get: async () => ({ items: [], unread: 0, total: 0 }) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn(), setAccountInternal: vi.fn() }))
vi.mock('@/utils/accountData', async (orig) => ({ ...(await orig()), linkAccountData: async () => {}, unlinkAccountData: () => {} }))

const claim = (id, displayName, decidedAt) => ({ id, status: 'verified', decidedAt, createdAt: decidedAt, player: { username: displayName.toLowerCase(), displayName } })
// Listed newest first, as the server sends them.
const THREE = [claim(3, 'Third Alt', '2026-03-01T00:00:00Z'), claim(2, 'Second Alt', '2026-02-01T00:00:00Z'), claim(1, 'First Main', '2026-01-01T00:00:00Z')]

async function load({ me = '', settings = {} } = {}) {
  vi.resetModules()
  localStorage.clear()
  if (me) localStorage.setItem('tickgains:me', JSON.stringify(me))
  account.settings = settings
  claims.mockResolvedValue({ contact: 'x', claims: THREE })
  return import('@/composables/useAuth')
}
const stored = () => JSON.parse(localStorage.getItem('tickgains:me') || '""')

describe('the selected and default profile', () => {
  beforeEach(() => saved.mockClear())

  it('lists the profiles with the first one claimed first, and selects it when nothing else was chosen', async () => {
    const auth = await load()
    await auth.initAuth()
    const { profiles, selectedProfile, defaultProfileChoice } = auth.useAuth()
    expect(profiles.value.map((p) => p.displayName)).toEqual(['First Main', 'Second Alt', 'Third Alt'])
    expect(selectedProfile.value.displayName).toBe('First Main')
    expect(defaultProfileChoice.value.displayName).toBe('First Main')
  })

  it('switches the selected profile, keeps it when the page is opened again, and leaves the default alone', async () => {
    const auth = await load()
    await auth.initAuth()
    await auth.chooseProfile('second alt')
    expect(stored()).toBe('Second Alt')
    const { selectedProfile, defaultProfileChoice } = auth.useAuth()
    expect(selectedProfile.value.displayName).toBe('Second Alt')
    expect(defaultProfileChoice.value.displayName).toBe('First Main')
    // A reload: the browser still says Second Alt, and the account has not been told otherwise.
    const again = await load({ me: 'Second Alt' })
    await again.initAuth()
    expect(again.useAuth().selectedProfile.value.displayName).toBe('Second Alt')
  })

  it('opens on the default profile after signing in, wherever the last visit left off', async () => {
    const auth = await load({ me: 'First Main', settings: { defaultProfile: 'Third Alt' } })
    await auth.logIn('a@b.test', 'pw')
    expect(auth.useAuth().selectedProfile.value.displayName).toBe('Third Alt')
    expect(stored()).toBe('Third Alt')
  })

  it('opens on the first profile claimed after signing in when no default was chosen', async () => {
    const auth = await load({ me: 'Third Alt' })
    await auth.logIn('a@b.test', 'pw')
    expect(auth.useAuth().selectedProfile.value.displayName).toBe('First Main')
  })

  it('saves a new default with the account, and falls back to the first claimed if that profile is gone', async () => {
    vi.useFakeTimers()
    const auth = await load()
    await auth.initAuth()
    auth.setDefaultProfile('Second Alt')
    await nextTick()
    await vi.advanceTimersByTimeAsync(700)
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ defaultProfile: 'Second Alt' }))
    expect(auth.useAuth().defaultProfileChoice.value.displayName).toBe('Second Alt')
    vi.useRealTimers()
    const gone = await load({ settings: { defaultProfile: 'Released Name' } })
    await gone.initAuth()
    expect(gone.useAuth().defaultProfileChoice.value.displayName).toBe('First Main')
  })
})
