// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClanRsvp from '@/components/clans/ClanRsvp.vue'
import ClanNextUp from '@/components/clans/ClanNextUp.vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { calendar: vi.fn(), calendarRsvp: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const future = Date.now() + 2 * 3_600_000
const item = (over = {}) => ({ id: 5, at: future, endsAt: null, rsvp: { going: 2, maybe: 1, mine: null, names: null }, ...over })
const mountRsvp = (props) => mount(ClanRsvp, { props: { slug: 'c', member: true, item: item(), ...props } })

beforeEach(() => {
  Object.values(clansApi).forEach((f) => f.mockReset())
})

describe('saying you are coming', () => {
  it('shows the counts to everyone and the buttons to members', () => {
    expect(mountRsvp().findAll('.crsvp-btn').map((b) => b.text())).toEqual(['Going', 'Maybe'])
    expect(mountRsvp().find('.crsvp-count').text()).toBe('2 going · 1 maybe')
    const outsider = mountRsvp({ member: false })
    expect(outsider.find('.crsvp-btn').exists()).toBe(false)
    expect(outsider.find('.crsvp-count').text()).toBe('2 going · 1 maybe')
  })
  it('is not there at all for an outsider when nobody has answered', () => {
    expect(mountRsvp({ member: false, item: item({ rsvp: { going: 0, maybe: 0, mine: null } }) }).find('.crsvp').exists()).toBe(false)
  })
  it('stops asking once the day is over but still shows the counts', () => {
    const w = mountRsvp({ item: item({ at: Date.now() - 6 * 3_600_000 }) })
    expect(w.find('.crsvp-btn').exists()).toBe(false)
    expect(w.find('.crsvp-count').exists()).toBe(true)
  })
  it('sends the answer for that day and passes the new counts up', async () => {
    const counts = { going: 3, maybe: 1, mine: 'going', names: null }
    clansApi.calendarRsvp.mockResolvedValue({ rsvp: counts })
    const w = mountRsvp()
    await w.findAll('.crsvp-btn')[0].trigger('click')
    await flushPromises()
    expect(clansApi.calendarRsvp).toHaveBeenCalledWith('c', 5, new Date(future).toISOString(), 'going')
    expect(w.emitted('changed')[0]).toEqual([counts])
  })
  it('marks the answer you gave, and tapping it again takes it back', async () => {
    clansApi.calendarRsvp.mockResolvedValue({ rsvp: { going: 1, maybe: 1, mine: null } })
    const w = mountRsvp({ item: item({ rsvp: { going: 2, maybe: 1, mine: 'maybe' } }) })
    const [going, maybe] = w.findAll('.crsvp-btn')
    expect(maybe.attributes('aria-pressed')).toBe('true')
    expect(going.attributes('aria-pressed')).toBe('false')
    await maybe.trigger('click')
    await flushPromises()
    expect(clansApi.calendarRsvp.mock.calls[0][3]).toBe('none')
  })
  it('says what went wrong', async () => {
    clansApi.calendarRsvp.mockRejectedValue(new ApiError('That event is over.', 400))
    const w = mountRsvp()
    await w.findAll('.crsvp-btn')[0].trigger('click')
    await flushPromises()
    expect(w.find('.crsvp-error').text()).toBe('That event is over.')
    expect(w.emitted('changed')).toBeUndefined()
  })
})

describe('Coming up on the Overview', () => {
  const iso = (h) => new Date(Date.now() + h * 3_600_000).toISOString()
  const events = [
    { id: 1, title: 'Mass', kind: 'mass', location: 'World 330', startsAt: iso(3), endsAt: null, repeats: false, rsvp: { going: 0, maybe: 0, mine: null } },
    { id: 2, title: 'Movie night', kind: 'social', location: '', startsAt: iso(30), endsAt: null, repeats: false, rsvp: { going: 1, maybe: 0, mine: null } },
  ]
  const races = [{ kind: 'competition', id: 9, title: 'Mining race', status: 'scheduled', startsAt: iso(8), endsAt: iso(80), url: '/competitions/9' }]
  const mountNext = (props = {}, out = { events, races, viewer: { role: 'member' } }) => {
    clansApi.calendar.mockResolvedValue(out)
    return mount(ClanNextUp, { props: { slug: 'c', ...props }, global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })
  }

  it('asks for the next two weeks and lists the next three things, soonest first', async () => {
    const w = mountNext()
    expect(w.find('.dash-sk').exists()).toBe(true)
    await flushPromises()
    const [, from, to] = clansApi.calendar.mock.calls[0]
    expect(Math.round((new Date(to) - new Date(from)) / 86_400_000)).toBe(14)
    expect(w.findAll('.cnext-row').map((r) => r.find('.ccal-title').text())).toEqual(['Mass', 'Mining race', 'Movie night'])
    expect(w.find('a.ccal-title').attributes('href')).toBe('/competitions/9')
  })
  it('lets a member answer right there', async () => {
    const w = mountNext()
    await flushPromises()
    expect(w.findAll('.crsvp-btn').length).toBe(4)
  })
  it('leaves the buttons to members: a visitor only sees the counts', async () => {
    const w = mountNext({}, { events, races, viewer: { role: null } })
    await flushPromises()
    expect(w.find('.crsvp-btn').exists()).toBe(false)
    expect(w.text()).toContain('1 going')
  })
  it('opens the calendar', async () => {
    const w = mountNext()
    await flushPromises()
    await w.find('.cl-sec-head .btn-text').trigger('click')
    expect(w.emitted('more')).toHaveLength(1)
  })
  it('hides itself when nothing is planned, except for someone who can add events', async () => {
    const empty = { events: [], races: [], viewer: { role: 'member' } }
    const visitor = mountNext({}, empty)
    await flushPromises()
    expect(visitor.find('section').exists()).toBe(false)
    const manager = mountNext({ canManage: true }, empty)
    await flushPromises()
    expect(manager.text()).toContain('Nothing is planned yet')
  })
  it('hides itself when the calendar cannot be read', async () => {
    clansApi.calendar.mockRejectedValue(new Error('down'))
    const w = mount(ClanNextUp, { props: { slug: 'c' } })
    await flushPromises()
    expect(w.find('section').exists()).toBe(false)
  })
})
