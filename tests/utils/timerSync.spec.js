import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mergeTools as clientMerge } from '@/utils/quickTools'
import { mergeTools as serverMerge } from '../../server/src/utils/userData.js'
import { clockOffset, noteServerTime, resetServerClock, serverNow } from '@/utils/serverClock'

// Timers follow the account across devices: a timer started on a phone is kept when a computer that did not know about it saves, and a timer taken
// off one device stays off. The client and the server join two copies by the same rules, so both are held to the same cases.
const NOW = Date.parse('2026-11-30T12:00:00.000Z')
const t = (id, startedAt, endsAt, label = id) => ({ id, label, startedAt, endsAt })
const at = (m) => new Date(NOW + m * 60_000).toISOString()
const tools = (over = {}) => ({ timers: [], recent: [], gone: {}, ...over })

describe.each([
  ['the browser', clientMerge],
  ['the server', serverMerge],
])('joining two copies of the timers (%s)', (_, merge) => {
  const join = (a, b, opts = {}) => merge(a, b, { now: NOW, ...opts })

  it('keeps a timer from each device', () => {
    const phone = tools({ timers: [t('herbs', at(-5), at(75))] })
    const computer = tools({ timers: [t('oak', at(-2), at(158))] })
    expect(join(phone, computer).timers.map((x) => x.id).sort()).toEqual(['herbs', 'oak'])
  })

  it('takes the timer that was started last when both devices have the same one', () => {
    const old = tools({ timers: [t('herbs', at(-30), at(50))] })
    const restarted = tools({ timers: [t('herbs', at(-1), at(79))] })
    expect(join(old, restarted).timers[0].endsAt).toBe(at(79))
    expect(join(restarted, old).timers[0].endsAt).toBe(at(79))
  })

  it('does not bring back a timer that was taken off, but keeps one started again after', () => {
    const phone = tools({ timers: [t('herbs', at(-30), at(50))] })
    const computer = tools({ gone: { herbs: at(-10) } })
    expect(join(phone, computer).timers).toEqual([])
    expect(join(computer, phone).timers).toEqual([])
    const again = tools({ timers: [t('herbs', at(-2), at(78))], gone: { herbs: at(-10) } })
    expect(join(again, computer).timers.map((x) => x.id)).toEqual(['herbs'])
  })

  it('forgets removals after eight days, and joins the recent timers', () => {
    const old = tools({ gone: { herbs: new Date(NOW - 9 * 86_400_000).toISOString(), oak: at(-5) } })
    expect(Object.keys(join(old, tools()).gone)).toEqual(['oak'])
    const a = tools({ recent: [{ label: 'Oak', seconds: 600 }] })
    const b = tools({ recent: [{ label: 'Oak', seconds: 600 }, { label: 'Magic', seconds: 60 }] })
    expect(join(a, b).recent).toEqual([{ label: 'Oak', seconds: 600 }, { label: 'Magic', seconds: 60 }])
  })

  it('takes the other settings from the side asked for', () => {
    const a = tools({ pins: [{ path: '/a', label: 'A' }] })
    const b = tools({ pins: [{ path: '/b', label: 'B' }] })
    expect(join(a, b, { preferB: true }).pins[0].path).toBe('/b')
    expect(join(a, b, { preferB: false }).pins[0].path).toBe('/a')
  })

  it('copes with nothing at all', () => {
    expect(join(undefined, undefined).timers).toEqual([])
    expect(join(null, tools({ timers: [t('x', at(-1), at(9))] })).timers).toHaveLength(1)
  })
})

describe('the server clock', () => {
  beforeEach(() => resetServerClock())

  it('counts against the server\'s time when it differs from the device\'s', () => {
    const sentAt = Date.now() - 200
    // The server says it is 90 seconds ahead of this device (the answer took 200 ms to come back)
    noteServerTime(new Date(Date.now() + 90_000 - 100).toISOString(), sentAt, Date.now())
    expect(Math.abs(clockOffset() - 90_000)).toBeLessThan(400)
    expect(Math.abs(serverNow() - (Date.now() + 90_000))).toBeLessThan(400)
  })

  it('ignores an answer without a time', () => {
    noteServerTime(undefined)
    noteServerTime('not a date')
    expect(clockOffset()).toBe(0)
  })
})

describe('timers use the server\'s time', () => {
  it('start and count down against the server clock, so a device a minute out still shows the right time left', async () => {
    const { useQuickTools } = await import('@/composables/useQuickTools')
    resetServerClock()
    // This device runs 60 seconds slow: the server is a minute ahead of it
    noteServerTime(new Date(Date.now() + 60_000).toISOString(), Date.now(), Date.now())
    const q = useQuickTools()
    for (const x of [...q.timers.value]) q.removeTimer(x.id)
    q.startTimer({ id: 'clock-test', label: 'Clock', seconds: 600 })
    const timer = q.timers.value.find((x) => x.id === 'clock-test')
    expect(Math.abs(Date.parse(timer.endsAt) - (Date.now() + 60_000 + 600_000))).toBeLessThan(500)
    expect(Math.abs(timer.left - 600_000)).toBeLessThan(1500)
    expect(Math.abs(Date.parse(timer.startedAt) - (Date.now() + 60_000))).toBeLessThan(500)
    q.removeTimer('clock-test')
    expect(q.timers.value.some((x) => x.id === 'clock-test')).toBe(false)
    resetServerClock()
  })
})
