// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClanCalendar from '@/components/clans/ClanCalendar.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { calendar: vi.fn(), calendarRsvp: vi.fn(), calendarAdd: vi.fn(), calendarUpdate: vi.fn(), calendarSkip: vi.fn(), calendarDelete: vi.fn(), calendarFeed: vi.fn(() => 'https://tickgains.com/api/clans/c/calendar.ics') } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const now = new Date()
const soon = (days, hour = 19) => new Date(now.getFullYear(), now.getMonth(), Math.min(now.getDate() + days, 27), hour).toISOString()
const botw = { id: 5, title: 'BOTW', kind: 'contest', description: '', location: 'World 330', startsAt: soon(0), endsAt: null, tz: 'UTC', repeatEvery: 1, repeatUntil: null, remindMinutes: 60, repeats: true, firstStartsAt: soon(0) }
const movie = { id: 6, title: 'Movie night', kind: 'social', description: 'Bring snacks', location: '', startsAt: soon(0, 21), endsAt: null, tz: 'UTC', repeatEvery: 0, repeatUntil: null, remindMinutes: 0, repeats: false, firstStartsAt: soon(0, 21) }
// An event still to come, whatever day of the month the tests run on (the month's own fixtures above stop at the 27th).
const inTwoHours = new Date(Date.now() + 2 * 3_600_000).toISOString()
const race = { kind: 'competition', id: 9, title: 'Mining race', status: 'running', startsAt: soon(0, 6), endsAt: soon(0, 8), url: '/competitions/9' }

const mountIt = (viewer = { canManage: true }, extra = {}, options = {}) => {
  clansApi.calendar.mockResolvedValue({ events: [botw, movie], races: [race], viewer, ...extra })
  return mount(ClanCalendar, { props: { slug: 'c' }, ...options, global: { stubs: { teleport: true, RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })
}

beforeEach(() => {
  localStorage.clear()
  Object.values(clansApi).forEach((f) => f.mockReset?.())
  clansApi.calendarFeed.mockReturnValue('https://tickgains.com/api/clans/c/calendar.ics')
})

describe('the clan calendar', () => {
  it('asks for the month shown and lists what is on, with competitions linked', async () => {
    const w = mountIt()
    expect(w.find('.dash-sk').exists()).toBe(true)
    await flushPromises()
    const [slug, from, to] = clansApi.calendar.mock.calls[0]
    expect(slug).toBe('c')
    expect(new Date(to) - new Date(from)).toBeLessThanOrEqual(62 * 86_400_000)
    expect(w.find('.dash-sk').exists()).toBe(false)
    const text = w.find('.ccal-agenda').text()
    expect(text).toContain('BOTW')
    expect(text).toContain('Movie night')
    expect(text).toContain('Bring snacks')
    expect(text).toContain('World 330')
    expect(w.find('a.ccal-title').attributes('href')).toBe('/competitions/9')
  })

  it('shows a card with the event\'s details when the mouse rests on it, and puts it away on leaving', async () => {
    vi.useFakeTimers()
    // The competition starts and ends on the same day here, which would fill the day's two chips, so it is left out.
    const w = mountIt({ canManage: true }, { races: [] }, { attachTo: document.body })
    await vi.runOnlyPendingTimersAsync()
    await flushPromises()
    const chip = w.findAll('.ccal-chip').find((c) => c.text() === 'BOTW')
    await chip.trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(300)
    expect(w.find('.ccal-card').exists()).toBe(true)
    const text = w.find('.ccal-card').text()
    for (const part of ['BOTW', 'World 330', 'Every week', '1 hour before']) expect(text).toContain(part)
    await chip.trigger('mouseleave')
    expect(w.find('.ccal-card').exists()).toBe(false)
    w.unmount()
    vi.useRealTimers()
  })

  it('goes to another month and asks again, and Today brings it back', async () => {
    const w = mountIt()
    await flushPromises()
    const title = w.find('.ccal-period').text()
    expect(w.find('.ccal-today').attributes('aria-current')).toBe('date')
    await w.find('[aria-label="Next month"]').trigger('click')
    await flushPromises()
    expect(clansApi.calendar).toHaveBeenCalledTimes(2)
    expect(w.find('.ccal-period').text()).not.toBe(title)
    expect(w.find('.ccal-today').attributes('aria-current')).toBeUndefined()
    await w.find('.ccal-today').trigger('click')
    await flushPromises()
    expect(w.find('.ccal-period').text()).toBe(title)
    expect(w.find('.ccal-today').attributes('aria-current')).toBe('date')
  })

  it('can show the week: seven days, asked for as seven days', async () => {
    const w = mountIt()
    await flushPromises()
    await w.findAll('[role="tab"]').find((t) => t.text() === 'Week').trigger('click')
    await flushPromises()
    expect(w.find('.ccal-grid').exists()).toBe(false)
    expect(w.findAll('.ccal-wday')).toHaveLength(7)
    const [, from, to] = clansApi.calendar.mock.calls.at(-1)
    expect(Math.round((new Date(to) - new Date(from)) / 86_400_000)).toBe(7)
    expect(new Date(from).getDay()).toBe(0)
    expect(w.find('.ccal-wday.today').exists()).toBe(true)
    expect(w.find('.ccal-week').text()).toContain('BOTW')
    expect(w.find('[aria-label="Next week"]').exists()).toBe(true)
  })

  it('can show a list of the coming weeks without the grid', async () => {
    const w = mountIt()
    await flushPromises()
    await w.findAll('[role="tab"]').find((t) => t.text() === 'List').trigger('click')
    await flushPromises()
    expect(w.find('.ccal-grid').exists()).toBe(false)
    expect(w.find('.ccal-week').exists()).toBe(false)
    expect(w.find('.ccal-agenda-head').exists()).toBe(false)
    expect(w.find('.ccal-agenda').text()).toContain('Movie night')
    const [, from, to] = clansApi.calendar.mock.calls.at(-1)
    expect(Math.round((new Date(to) - new Date(from)) / 86_400_000)).toBe(42)
    expect(w.find('[aria-label="Next 6 weeks"]').exists()).toBe(true)
  })

  it('lets a member say they are coming, and shows the new count at once', async () => {
    const mine = { going: 1, maybe: 0, mine: 'going', names: { going: ['Me'], maybe: [] } }
    clansApi.calendarRsvp.mockResolvedValue({ rsvp: mine })
    const w = mountIt({ role: 'member', canManage: false }, { events: [{ ...movie, startsAt: inTwoHours, repeats: false, rsvp: { going: 0, maybe: 0, mine: null, names: { going: [], maybe: [] } } }], races: [] })
    await flushPromises()
    expect(w.find('.crsvp-count').exists()).toBe(false)
    await w.findAll('.crsvp-btn')[0].trigger('click')
    await flushPromises()
    expect(clansApi.calendarRsvp).toHaveBeenCalledWith('c', 6, inTwoHours, 'going')
    expect(w.find('.crsvp-count').text()).toBe('1 going')
    expect(w.find('.crsvp-btn.on').text()).toBe('Going')
  })

  it('shows a visitor the counts but no buttons', async () => {
    const w = mountIt({ role: null, canManage: false }, { events: [{ ...movie, startsAt: inTwoHours, repeats: false, rsvp: { going: 4, maybe: 0, mine: null, names: null } }], races: [] })
    await flushPromises()
    expect(w.find('.crsvp-btn').exists()).toBe(false)
    expect(w.find('.crsvp-count').text()).toBe('4 going')
  })

  it('remembers the view for next time', async () => {
    const w = mountIt()
    await flushPromises()
    await w.findAll('[role="tab"]').find((t) => t.text() === 'Week').trigger('click')
    expect(localStorage.getItem('tickgains-clan-calendar-view')).toBe('week')
    const again = mountIt()
    await flushPromises()
    expect(again.find('[role="tab"][aria-selected="true"]').text()).toBe('Week')
    expect(again.find('.ccal-week').exists()).toBe(true)
  })

  it('shows only the day picked, and the whole month again on request', async () => {
    const w = mountIt()
    await flushPromises()
    const busy = w.findAll('.ccal-day.busy').find((d) => d.classes().includes('today')) || w.find('.ccal-day.busy')
    await busy.trigger('click')
    expect(w.find('.ccal-agenda-head').text()).toContain('Show the whole month')
    await w.find('.ccal-agenda-head button').trigger('click')
    expect(w.find('.ccal-agenda-head').text()).not.toContain('Show the whole month')
  })

  it('gives members no way to change it, and owners and moderators one', async () => {
    const member = mountIt({ canManage: false })
    await flushPromises()
    expect(member.text()).not.toContain('Add an event')
    expect(member.find('.ccal-manage').exists()).toBe(false)
    const owner = mountIt()
    await flushPromises()
    expect(owner.text()).toContain('Add an event')
    expect(owner.find('.ccal-manage').exists()).toBe(true)
  })

  it('adds an event and reloads', async () => {
    clansApi.calendarAdd.mockResolvedValue({ event: movie })
    const w = mountIt()
    await flushPromises()
    await w.find('.ccal-actions .btn-primary').trigger('click')
    await w.find('input[type="text"]').setValue('Nex mass')
    await w.find('form').trigger('submit')
    await flushPromises()
    const [slug, body] = clansApi.calendarAdd.mock.calls[0]
    expect(slug).toBe('c')
    expect(body).toMatchObject({ title: 'Nex mass', kind: 'event', repeatEvery: 0, remindMinutes: 60 })
    expect(w.find('form').exists()).toBe(false)
  })

  it('opens the form as a window, and closes it with Cancel, the cross or Escape without saving', async () => {
    const w = mountIt()
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    for (const close of [() => w.find('.ccal-form .btn-ghost').trigger('click'), () => w.find('[aria-label="Close"]').trigger('click'), () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))]) {
      await w.find('.ccal-actions .btn-primary').trigger('click')
      expect(w.find('[role="dialog"]').attributes('aria-modal')).toBe('true')
      await close()
      await flushPromises()
      expect(w.find('[role="dialog"]').exists()).toBe(false)
    }
    expect(clansApi.calendarAdd).not.toHaveBeenCalled()
  })

  it('says the form is for other events, and that competitions and bingos are added by themselves', async () => {
    const w = mountIt()
    await flushPromises()
    await w.find('.ccal-actions .btn-primary').trigger('click')
    expect(w.find('.ccal-intro').text()).toContain('Competitions and bingos are added automatically')
  })

  it('opens the Kind list toward the left, so the window does not cut it off', async () => {
    const w = mountIt()
    await flushPromises()
    await w.find('.ccal-actions .btn-primary').trigger('click')
    await w.find('[aria-label="Kind of event"]').trigger('click')
    expect(w.find('.ccal-kind .ssel-menu').exists()).toBe(true)
    expect(w.find('.ccal-kind .ssel-menu').classes()).not.toContain('left')
  })

  it('keeps the form open and says why when the server refuses', async () => {
    const { ApiError } = await import('@/api/client')
    clansApi.calendarAdd.mockRejectedValue(new ApiError('Give the event a name.', 400))
    const w = mountIt()
    await flushPromises()
    await w.find('.ccal-actions .btn-primary').trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('form').exists()).toBe(true)
    expect(w.find('[role="alert"]').text()).toBe('Give the event a name.')
  })

  it('changes a repeating event as a whole, from its first time', async () => {
    clansApi.calendarUpdate.mockResolvedValue({ event: botw })
    const w = mountIt()
    await flushPromises()
    await w.findAll('.ccal-manage button').find((b) => b.text() === 'Change every one').trigger('click')
    expect(w.find('#ccal-modal-h').text()).toBe('Change this event')
    expect(w.find('input[type="text"]').element.value).toBe('BOTW')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(clansApi.calendarUpdate.mock.calls[0].slice(0, 2)).toEqual(['c', 5])
  })

  it('needs a second click to skip a day or delete', async () => {
    clansApi.calendarSkip.mockResolvedValue({ skipped: true })
    clansApi.calendarDelete.mockResolvedValue({ deleted: true })
    const w = mountIt()
    await flushPromises()
    const button = (label) => w.findAll('.ccal-manage button').find((b) => b.text().startsWith(label))
    await button('Skip this day').trigger('click')
    expect(clansApi.calendarSkip).not.toHaveBeenCalled()
    await button('Skip this day?').trigger('click')
    await flushPromises()
    expect(clansApi.calendarSkip).toHaveBeenCalledWith('c', 5, botw.startsAt)
    await button('Delete').trigger('click')
    expect(clansApi.calendarDelete).not.toHaveBeenCalled()
    await button('Delete').trigger('click')
    await flushPromises()
    expect(clansApi.calendarDelete).toHaveBeenCalledWith('c', expect.any(Number))
  })

  it('says so when nothing is planned', async () => {
    const w = mountIt({ canManage: false }, { events: [], races: [] })
    await flushPromises()
    expect(w.find('.ccal-agenda').text()).toContain('Nothing is planned this month.')
  })
})
