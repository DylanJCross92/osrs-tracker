import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import WrappedShareModal from '@/components/wrapped/WrappedShareModal.vue'

vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
import { track } from '@/utils/analytics'

const wrapped = { username: 'zezima', displayName: 'Zezima', year: 2026, totalXp: 41_171_233, daily: true, activeDays: 293, persona: { title: 'The Grinder' }, slides: ['summary', 'xp'] }
const mountIt = (props = {}) => mount(WrappedShareModal, { props: { wrapped, mode: 'main', slide: 'summary', ...props }, global: { stubs: { Teleport: true, SharePreview: true, CopyButton: { template: '<button><slot /></button>' } } } })
const link = (w, text) => w.findAll('a.btn').find((a) => a.text() === text)

describe('sharing a Wrapped', () => {
  beforeEach(() => track.mockClear())

  it('has Facebook and WhatsApp as well as X and Reddit, each link marked with its own name', () => {
    const w = mountIt()
    const fb = new URL(link(w, 'Facebook').attributes('href'))
    expect(fb.hostname).toBe('www.facebook.com')
    expect(new URL(fb.searchParams.get('u')).searchParams.get('utm_source')).toBe('wrapped-facebook')
    const wa = new URL(link(w, 'WhatsApp').attributes('href'))
    expect(wa.hostname).toBe('wa.me')
    expect(wa.searchParams.get('text')).toContain('utm_source=wrapped-whatsapp')
    expect(new URL(new URL(link(w, 'Post on X').attributes('href')).searchParams.get('url')).searchParams.get('utm_source')).toBe('wrapped-x')
    expect(new URL(new URL(link(w, 'Reddit').attributes('href')).searchParams.get('url')).searchParams.get('utm_source')).toBe('wrapped-reddit')
  })

  it('asks readers to beat the year, for the main account only', () => {
    expect(mountIt().find('.wrs-text').text()).toContain('Think you can beat it?')
    expect(mountIt({ mode: 'hardcore' }).find('.wrs-text').text()).not.toContain('Think you can beat it?')
  })

  it('copies the caption when Facebook opens, since Facebook only takes the link from the page', async () => {
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const w = mountIt()
    await link(w, 'Facebook').trigger('click')
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Think you can beat it? #TickGainsWrapped'))
  })

  it('counts a click on each button by its name', async () => {
    const w = mountIt()
    await link(w, 'Facebook').trigger('click')
    await link(w, 'WhatsApp').trigger('click')
    expect(track.mock.calls.map((c) => c[1].method)).toEqual(['facebook', 'whatsapp'])
  })
})
