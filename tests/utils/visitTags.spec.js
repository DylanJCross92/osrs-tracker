import { beforeEach, describe, expect, it, vi } from 'vitest'

const visit = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('@/api/stats', () => ({ statsApi: { visit } }))
vi.mock('@/utils/analytics', async (original) => ({ ...(await original()), isInternalTraffic: () => false, track: vi.fn() }))
vi.mock('@/composables/useAuth', () => ({ authReady: () => Promise.resolve(), useAuth: () => ({ loggedIn: { value: false }, isAdmin: { value: false } }) }))

describe('arriving through a tagged link', () => {
  beforeEach(() => {
    vi.resetModules()
    visit.mockClear()
    localStorage.clear()
  })

  const arrive = async (url) => {
    window.history.replaceState(null, '', url)
    const { createAppRouter } = await import('@/router')
    const router = createAppRouter()
    await router.push(url)
    await router.isReady()
  }

  it('counts the source, and the tag as it was written', async () => {
    await arrive('/planner?utm_source=chatgpt.com')
    expect(visit).toHaveBeenCalledWith('site', 'chatgpt', '')
    expect(visit).toHaveBeenCalledWith('utm', 'chatgpt', 'chatgpt.com')
  })

  it('counts a tag even when this browser has already visited today, once a day', async () => {
    await arrive('/planner')
    await arrive('/planner?utm_source=newsletter')
    await arrive('/planner?utm_source=newsletter')
    expect(visit.mock.calls.filter((c) => c[0] === 'site')).toHaveLength(1)
    expect(visit.mock.calls.filter((c) => c[0] === 'utm')).toEqual([['utm', 'other', 'newsletter']])
  })
})
