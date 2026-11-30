import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

import { checkForNewVersion, entryIn, runningEntry, updateAvailable, updateOnNavigate } from '@/composables/useNewVersion'
import { rememberToolForReload, takeRememberedTool } from '@/utils/staleDeploy'
import { lazyView } from '@/utils/lazyView'

const html = (hash) => `<!doctype html><html><head><script type="module" crossorigin src="/assets/index-${hash}.js"></script><link rel="stylesheet" href="/assets/index-x.css"></head><body></body></html>`
const setRunning = (hash) => {
  document.head.querySelectorAll('script[data-test-entry]').forEach((s) => s.remove())
  if (!hash) return
  const s = document.createElement('script')
  s.type = 'module'
  s.setAttribute('src', `/assets/index-${hash}.js`)
  s.setAttribute('data-test-entry', '1')
  document.head.appendChild(s)
}
const reply = (hash) => vi.fn().mockResolvedValue({ ok: true, text: async () => html(hash) })

beforeEach(() => {
  updateAvailable.value = false
  setRunning(null)
})
afterEach(() => vi.unstubAllGlobals())

describe('noticing that a newer version is out', () => {
  it('reads the entry file out of a page', () => {
    expect(entryIn(html('abc123'))).toBe('/assets/index-abc123.js')
    expect(entryIn('<html></html>')).toBe('')
    expect(entryIn(undefined)).toBe('')
  })

  it('knows which version this tab is running', () => {
    expect(runningEntry()).toBe('')
    setRunning('old111')
    expect(runningEntry()).toBe('/assets/index-old111.js')
  })

  it('says a newer version is out when the home page names a different entry file', async () => {
    setRunning('old111')
    vi.stubGlobal('fetch', reply('new222'))
    expect(await checkForNewVersion({ force: true })).toBe(true)
    expect(updateAvailable.value).toBe(true)
  })

  it('says nothing when it is the same version, when it cannot look, or in development', async () => {
    setRunning('same1')
    vi.stubGlobal('fetch', reply('same1'))
    expect(await checkForNewVersion({ force: true })).toBe(false)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await checkForNewVersion({ force: true })).toBe(false)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
    expect(await checkForNewVersion({ force: true })).toBe(false)
    setRunning(null)
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    expect(await checkForNewVersion({ force: true })).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('a part of the page whose file has gone', () => {
  const host = (loader) => {
    const Part = lazyView(loader)
    return mount(defineComponent({ render: () => h('div', [h(Part)]) }))
  }

  const STALE = () => new TypeError('Failed to fetch dynamically imported module: /assets/QtXp-old.js')

  it('reloads the page by itself to get the new version, and shows "Updating" meanwhile', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload, assign: vi.fn() })
    sessionStorage.clear()
    const before = vi.fn()
    const gone = vi.fn().mockRejectedValue(STALE())
    const Part = lazyView(gone, { beforeReload: before })
    const w = mount(defineComponent({ render: () => h('div', [h(Part)]) }))
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(before).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(w.find('.lf-updating').exists()).toBe(true))
    expect(w.find('.lf').exists()).toBe(false)
    // A file that is gone is not tried again
    expect(gone).toHaveBeenCalledTimes(1)
    expect(updateAvailable.value).toBe(true)
    w.unmount()
  })

  it('explains itself, with a button, only when a reload was just done and the file is still missing', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload, assign: vi.fn() })
    sessionStorage.setItem('tickgains:stale-reload', String(Date.now()))
    const w = host(vi.fn().mockRejectedValue(STALE()))
    await vi.waitFor(() => expect(w.find('.lf').exists()).toBe(true))
    expect(w.find('.lf').text()).toContain('has been updated')
    expect(w.find('.lf .btn').text()).toContain('Reload')
    expect(reload).not.toHaveBeenCalled()
    w.unmount()
    sessionStorage.clear()
  })

  it('tries again when the failure was something else, like a dropped connection', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('network down')).mockResolvedValue({ __esModule: true, default: { render: () => h('p', { id: 'ok' }, 'loaded') } })
    const w = host(loader)
    await vi.waitFor(() => expect(w.find('#ok').exists()).toBe(true), { timeout: 3000 })
    expect(loader).toHaveBeenCalledTimes(2)
    expect(updateAvailable.value).toBe(false)
    w.unmount()
  })
})


describe('updating quietly when the next page is opened', () => {
  beforeEach(() => sessionStorage.clear())

  it('does nothing while no newer version is out, or before the first page has opened', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, reload: vi.fn() })
    expect(updateOnNavigate({ fullPath: '/planner' }, { name: 'players' })).toBe(false)
    updateAvailable.value = true
    expect(updateOnNavigate({ fullPath: '/planner' }, { name: undefined })).toBe(false)
    expect(assign).not.toHaveBeenCalled()
  })

  it('loads the page asked for fresh from the server once a newer version is out, and never twice in a row', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign, reload: vi.fn() })
    updateAvailable.value = true
    expect(updateOnNavigate({ fullPath: '/planner?x=1' }, { name: 'players' })).toBe(true)
    expect(assign).toHaveBeenCalledWith('/planner?x=1')
    // A second try straight away would be a loop: it is left to the page
    expect(updateOnNavigate({ fullPath: '/discover' }, { name: 'players' })).toBe(false)
    expect(assign).toHaveBeenCalledTimes(1)
  })
})

describe('giving back what was open after an update reload', () => {
  it('remembers a tool once, for a moment', () => {
    sessionStorage.clear()
    expect(takeRememberedTool()).toBe('')
    rememberToolForReload('timers')
    expect(takeRememberedTool()).toBe('timers')
    expect(takeRememberedTool()).toBe('')
    sessionStorage.setItem('tickgains:reopen-tool', JSON.stringify({ id: 'xp', at: Date.now() - 10 * 60_000 }))
    expect(takeRememberedTool()).toBe('')
  })
})
