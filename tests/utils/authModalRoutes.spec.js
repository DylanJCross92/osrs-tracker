import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('@/composables/useAuth', () => ({
  authReady: () => Promise.resolve(),
  useAuth: () => ({ loggedIn: { value: false }, isAdmin: { value: false } }),
}))

// Inside the app, logging in and signing up open a window instead of leaving the page.
describe('log in and sign up from inside the app', () => {
  let router
  let authModal
  beforeEach(async () => {
    vi.resetModules()
    ;({ authModal } = await import('@/composables/useAuthModal'))
    authModal.open = false
    const { createAppRouter } = await import('@/router')
    router = createAppRouter()
    await router.push('/planner')
    await router.isReady()
  })

  it('opens the window and stays on the page', async () => {
    await router.push({ name: 'signup', query: { next: '/planner' } })
    expect(authModal.open).toBe(true)
    expect(authModal.mode).toBe('signup')
    expect(router.currentRoute.value.path).toBe('/planner')
  })

  it('does the same when a page needs an account, and remembers where it was headed', async () => {
    await router.push('/account')
    expect(authModal.open).toBe(true)
    expect(authModal.mode).toBe('login')
    expect(authModal.goTo).toBe('/account')
    expect(router.currentRoute.value.path).toBe('/planner')
  })
})
