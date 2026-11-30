import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mergeTools as serverMerge } from '../../server/src/utils/userData.js'

// Two devices on one account, with the server played by a small stand-in that joins the tools the way the real one does.
const server = { data: {}, now: () => new Date().toISOString() }
const getData = vi.fn()
const saveData = vi.fn()
vi.mock('@/api/auth', () => ({ authApi: { getData, saveData } }))

const KEY = 'tickgains-quick-tools-v1'
const iso = (ms) => new Date(ms).toISOString()
const timer = (id, startedMs, endsMs) => ({ id, label: id, startedAt: iso(startedMs), endsAt: iso(endsMs) })
const read = () => JSON.parse(localStorage.getItem(KEY) || 'null')

let account
beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
  server.data = {}
  getData.mockReset().mockImplementation(async (keys) => ({ data: keys?.length ? Object.fromEntries(keys.filter((k) => k in server.data).map((k) => [k, server.data[k]])) : server.data, now: server.now() }))
  saveData.mockReset().mockImplementation(async (payload) => {
    for (const [name, entry] of Object.entries(payload)) {
      server.data[name] = name === 'tools' ? { ...entry, value: serverMerge(server.data.tools?.value, entry.value, { preferB: true }) } : entry
    }
    return { data: server.data, now: server.now() }
  })
})

async function signedIn() {
  account = await import('@/utils/accountData')
  await account.linkAccountData()
  return account
}
// What a phone does: it saves its own timers, and the server joins them with the account's.
const phoneSaves = (tools) => {
  server.data.tools = { value: serverMerge(server.data.tools?.value, tools, { preferB: true }), updatedAt: new Date(Date.now() + 1000).toISOString() }
}

describe('timers across devices', () => {
  it('shows a timer started on the phone on the computer without a reload', async () => {
    const acc = await signedIn()
    const now = Date.now()
    phoneSaves({ timers: [timer('herbs', now - 60_000, now + 80 * 60_000)] })
    expect(await acc.pullTools()).toBe(true)
    expect(read().timers.map((t) => t.id)).toEqual(['herbs'])
    // The same time left, whichever device looks: the end is a moment, not a count of minutes the page has been open
    expect(Date.parse(read().timers[0].endsAt)).toBe(now + 80 * 60_000)
  })

  it('keeps both devices\' timers when they started different ones', async () => {
    const acc = await signedIn()
    const now = Date.now()
    localStorage.setItem(KEY, JSON.stringify({ timers: [timer('oak', now - 1000, now + 9_000_000)] }))
    await vi.waitFor(() => expect(server.data.tools?.value.timers.map((t) => t.id)).toEqual(['oak']), { timeout: 3000 })
    phoneSaves({ timers: [timer('herbs', now - 2000, now + 4_800_000)] })
    await acc.pullTools()
    await flushPromises()
    expect(read().timers.map((t) => t.id).sort()).toEqual(['herbs', 'oak'])
    expect(server.data.tools.value.timers.map((t) => t.id).sort()).toEqual(['herbs', 'oak'])
  })

  it('takes a timer off here when it was removed on the phone', async () => {
    const acc = await signedIn()
    const now = Date.now()
    phoneSaves({ timers: [timer('herbs', now - 60_000, now + 80 * 60_000)] })
    await acc.pullTools()
    expect(read().timers).toHaveLength(1)
    phoneSaves({ timers: [], gone: { herbs: iso(now + 1000) } })
    await acc.pullTools()
    expect(read().timers).toEqual([])
    expect(read().gone.herbs).toBeTruthy()
  })

  it('does nothing when signed out', async () => {
    account = await import('@/utils/accountData')
    expect(account.isLinked()).toBe(false)
    expect(await account.pullTools()).toBe(false)
    expect(getData).not.toHaveBeenCalled()
  })

  it('learns the server\'s clock from the account', async () => {
    const clock = await import('@/utils/serverClock')
    server.now = () => new Date(Date.now() + 120_000).toISOString()
    await signedIn()
    expect(Math.abs(clock.clockOffset() - 120_000)).toBeLessThan(1500)
    server.now = () => new Date().toISOString()
  })
})
