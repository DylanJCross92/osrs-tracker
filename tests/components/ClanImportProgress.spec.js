// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClanImportProgress from '@/components/clans/ClanImportProgress.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { importProgress: vi.fn() } }))

const progress = (extra = {}) => ({ import: { status: 'running', total: 10, added: 2, remaining: 8, skipped: [], skippedCount: 0, historyFilling: 0, ...extra } })

beforeEach(() => {
  vi.useFakeTimers()
  clansApi.importProgress.mockReset()
  localStorage.clear()
})
afterEach(() => vi.useRealTimers())

describe('the import progress strip', () => {
  it('can be folded to its top line, and stays folded on the next visit', async () => {
    clansApi.importProgress.mockResolvedValue(progress({ skippedCount: 1, skipped: [{ name: 'Gone', reason: 'No such player' }] }))
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    const details = () => w.find('#cimp-details').attributes('style') || ''
    expect(details()).not.toContain('display: none')
    expect(w.find('.cimp-skipped').exists()).toBe(true)
    await w.find('.cimp-collapse').trigger('click')
    expect(details()).toContain('display: none')
    expect(w.find('.cimp-collapse').attributes('aria-expanded')).toBe('false')
    expect(w.find('.cimp-strip').classes()).toContain('is-collapsed')
    expect(w.find('.cimp-skipped').exists()).toBe(false)
    expect(w.find('.cimp-title').text()).toBe('Importing your clan from Wise Old Man') // the top line stays
    expect(w.find('.cimp-pct').text()).toBe('20%')
    expect(w.find('.cimp-edge').attributes('aria-valuenow')).toBe('20') // the bar moves to the bottom edge
    expect(w.find('.cimp-edge i').attributes('style')).toContain('width: 20%')
    const again = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(again.find('.cimp-collapse').attributes('aria-expanded')).toBe('false')
    await again.find('.cimp-collapse').trigger('click')
    expect(again.find('.cimp-collapse').attributes('aria-expanded')).toBe('true')
    expect(again.find('.cimp-edge').exists()).toBe(false)
  })

  it('can be closed once the import is over, and stays closed for that clan', async () => {
    clansApi.importProgress.mockResolvedValue(progress({ status: 'done', remaining: 0, skippedCount: 1, skipped: [{ name: 'Gone', reason: 'No such player' }] }))
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    await w.find('.cimp-close').trigger('click')
    expect(w.find('.cimp-strip').exists()).toBe(false)
    // Next visit, and a reload of the page: still closed. Another clan is not affected.
    const again = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(again.find('.cimp-strip').exists()).toBe(false)
    const other = mount(ClanImportProgress, { props: { slug: 'other' } })
    await flushPromises()
    expect(other.find('.cimp-strip').exists()).toBe(true)
  })

  it('cannot be closed while the import is still running', async () => {
    clansApi.importProgress.mockResolvedValue(progress())
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.find('.cimp-close').exists()).toBe(false)
  })

  it('shows nothing when the clan was not imported', async () => {
    clansApi.importProgress.mockResolvedValue({ import: null })
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.text()).toBe('')
  })

  it('shows how far along it is, and asks again every few seconds, not in a tight loop', async () => {
    clansApi.importProgress.mockResolvedValue(progress())
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.text()).toContain('2 of 10 done')
    expect(w.text()).toContain('8 to go')
    expect(w.text()).toContain('Step 1: Create players')
    expect(w.text()).toContain('Step 2: Import historical data from Wise Old Man')
    expect(w.findAll('.cimp-step').map((l) => l.classes().find((c) => c.startsWith('is-')))).toEqual(['is-active', 'is-waiting'])
    expect(w.find('.cimp-pct').text()).toBe('20%')
    expect(w.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('20')
    expect(clansApi.importProgress).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(4_000)
    expect(clansApi.importProgress).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(clansApi.importProgress).toHaveBeenCalledTimes(2)
  })

  it('updates, tells the page to refresh its members when more were added, and stops when finished', async () => {
    clansApi.importProgress.mockResolvedValueOnce(progress())
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    clansApi.importProgress.mockResolvedValueOnce(progress({ added: 6, remaining: 4 }))
    await vi.advanceTimersByTimeAsync(5_500)
    expect(w.text()).toContain('6 of 10 done')
    expect(w.emitted('progress')).toHaveLength(1)
    clansApi.importProgress.mockResolvedValue(progress({ status: 'done', added: 9, remaining: 0, skipped: [{ name: 'Old Name', reason: 'Not found on the OSRS hiscores' }], skippedCount: 1 }))
    await vi.advanceTimersByTimeAsync(5_500)
    expect(w.text()).toContain('Imported from Wise Old Man')
    expect(w.emitted('progress')).toHaveLength(2)
    const calls = clansApi.importProgress.mock.calls.length
    await vi.advanceTimersByTimeAsync(60_000)
    expect(clansApi.importProgress.mock.calls.length).toBe(calls)
  })

  it('lists the names that could not be added, with the reason', async () => {
    clansApi.importProgress.mockResolvedValue(progress({ status: 'done', remaining: 0, skipped: [{ name: 'Old Name', reason: 'Not found on the OSRS hiscores' }], skippedCount: 1 }))
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.text()).toContain('1 name was not added')
    expect(w.text()).not.toContain('Old Name')
    await w.find('.cimp-toggle').trigger('click')
    expect(w.text()).toContain('Old Name')
    expect(w.text()).toContain('Not found on the OSRS hiscores')
  })

  it('works out how long is left once it has seen it move', async () => {
    clansApi.importProgress.mockResolvedValueOnce(progress({ total: 100, added: 10, remaining: 90 }))
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.text()).not.toContain('left')
    clansApi.importProgress.mockResolvedValue(progress({ total: 100, added: 20, remaining: 80 }))
    await vi.advanceTimersByTimeAsync(5_500)
    expect(w.text()).toMatch(/about \d+ minutes? left|about a minute left/)
  })

  it('keeps going after the members are in: shows the past progress filling, and asks less often until it is done', async () => {
    clansApi.importProgress.mockResolvedValueOnce(progress({ status: 'done', total: 10, added: 10, remaining: 0, historyFilling: 6 }))
    const w = mount(ClanImportProgress, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.findAll('.cimp-step').map((l) => l.classes().find((c) => c.startsWith('is-')))).toEqual(['is-done', 'is-active'])
    expect(w.text()).toContain('10 players added')
    expect(w.text()).toContain('4 of 10 members ready')
    expect(w.text()).toContain('6 still waiting')
    expect(w.find('.cimp-pct').text()).toBe('40%')
    clansApi.importProgress.mockResolvedValue(progress({ status: 'done', total: 10, added: 10, remaining: 0, historyFilling: 0 }))
    await vi.advanceTimersByTimeAsync(14_000)
    expect(clansApi.importProgress).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(clansApi.importProgress).toHaveBeenCalledTimes(2)
    expect(w.text()).toBe('')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(clansApi.importProgress).toHaveBeenCalledTimes(2)
  })
})
