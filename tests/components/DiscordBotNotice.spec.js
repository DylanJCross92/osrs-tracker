// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'

const route = { name: 'discover', params: {}, query: {} }
const track = vi.fn()
// The limit on how many banners show has its own test; here every banner may.
vi.mock('@/composables/noticeLimit', () => ({ isRecent: () => true }))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/utils/analytics', () => ({ track: (...a) => track(...a) }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: { value: '' } }) }))

// The note remembers what was seen as soon as it loads, so each test starts from a fresh copy of it.
async function open({ name = 'discover', seen, now = '2026-12-23T12:00:00Z', component = 'DiscordBotNotice', resolutionsSeen = true } = {}) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(now))
  vi.resetModules()
  localStorage.clear()
  if (resolutionsSeen) localStorage.setItem('tickgains:resolutions-notice-seen', 'resolutions-2026-12')
  if (seen) localStorage.setItem('tickgains:discord-bot-notice-seen', seen)
  Object.assign(route, { name })
  const C = (await import(`../../src/components/${component}.vue`)).default
  const w = mount(C, { global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}

describe('the note about the Discord bot', () => {
  afterEach(() => {
    vi.useRealTimers()
    track.mockClear()
  })

  it('names the commands and links to adding the bot, in a new tab', async () => {
    const w = await open()
    expect(w.text()).toContain('New: the TickGains Discord bot')
    for (const c of ['/gains', '/stats', '/plan', '/wrapped', '/quest', '/price', '/xp', '/compare']) expect(w.text()).toContain(c)
    const link = w.find('a.whatsnew-go')
    expect(link.attributes('href')).toBe('https://discord.com/oauth2/authorize?client_id=1585129808944431258')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toContain('noopener')
  })

  it('is gone for good once closed or followed', async () => {
    const w = await open()
    await w.find('button[aria-label="Dismiss"]').trigger('click')
    expect(w.find('aside').exists()).toBe(false)
    expect(localStorage.getItem('tickgains:discord-bot-notice-seen')).toBe('discord-bot-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_close', expect.objectContaining({ notice: 'discord-bot-2026-12', kind: 'discord_bot' }))
    expect((await open({ seen: 'discord-bot-2026-12' })).find('aside').exists()).toBe(false)
    const followed = await open()
    await followed.find('a.whatsnew-go').trigger('click')
    expect(localStorage.getItem('tickgains:discord-bot-notice-seen')).toBe('discord-bot-2026-12')
    expect(track).toHaveBeenCalledWith('feature_notice_open', expect.objectContaining({ notice: 'discord-bot-2026-12' }))
  })

  it('stays off sign-in, Wrapped and admin pages, and only runs between its start and end dates', async () => {
    for (const name of ['login', 'wrapped', 'adminStats']) expect((await open({ name })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2026-12-20T12:00:00Z' })).find('aside').exists()).toBe(false)
    expect((await open({ now: '2027-01-23T12:00:00Z' })).find('aside').exists()).toBe(false)
  })

  it('comes before the Twins note, which waits until it has been seen', async () => {
    const twins = await open({ component: 'TwinNotice' })
    expect(twins.find('aside').exists()).toBe(false)
    const after = await open({ component: 'TwinNotice', seen: 'discord-bot-2026-12' })
    expect(after.find('aside').exists()).toBe(true)
  })

  it('waits for the New Year resolutions note, which comes first', async () => {
    // from the day that note starts
    const waiting = await open({ now: '2026-12-27T12:00:00Z', resolutionsSeen: false })
    expect(waiting.find('aside').exists()).toBe(false)
    const after = await open({ now: '2026-12-27T12:00:00Z' })
    expect(after.find('aside').exists()).toBe(true)
  })
})
