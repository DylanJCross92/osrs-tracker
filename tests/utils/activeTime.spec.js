import { describe, expect, it } from 'vitest'
import { IDLE_MS, SEND_MS, TICK_MS, areaOf, createActiveTimer } from '@/utils/activeTime'

// A clock the tests move by hand, so nothing waits.
function setup({ visible = true } = {}) {
  let t = 1_000_000
  let shown = visible
  const sent = []
  const timer = createActiveTimer({ now: () => t, visible: () => shown, send: (p) => sent.push(p) })
  const pass = (ms, { every = TICK_MS } = {}) => {
    for (let spent = 0; spent < ms; spent += every) {
      t += Math.min(every, ms - spent)
      timer.tick()
    }
  }
  return { timer, sent, pass, advance: (ms) => (t += ms), show: (v) => (shown = v) }
}

describe('areaOf', () => {
  it('keeps only the first part of the page address, never a name or a query', () => {
    expect(areaOf('/player/Zezima?tab=stats#top')).toBe('/player')
    expect(areaOf('/planner/12/edit')).toBe('/planner')
    expect(areaOf('/')).toBe('/')
    expect(areaOf('')).toBe('/')
    expect(areaOf('/Items')).toBe('/items')
  })
})

describe('active time', () => {
  it('counts nothing until the person has touched the page', () => {
    const { timer, sent, pass } = setup()
    pass(3 * SEND_MS)
    expect(timer.pending()).toBe(0)
    expect(sent).toEqual([])
  })

  it('counts time while the page is in view and used, and sends about a minute at a time', () => {
    const { timer, sent, pass } = setup()
    timer.setPage('/planner')
    timer.touch()
    pass(SEND_MS)
    expect(sent).toEqual([{ secs: 60, page_path: '/planner' }])
    expect(timer.pending()).toBe(0)
  })

  it('stops counting a minute after the last touch, and starts again on the next one', () => {
    const { timer, sent, pass } = setup()
    timer.touch()
    pass(IDLE_MS)
    expect(sent).toEqual([{ secs: 60, page_path: '/' }])
    // Nothing touched for another 25 seconds: past the minute, so none of it counts.
    pass(5 * TICK_MS)
    expect(timer.pending()).toBe(0)
    timer.flush()
    expect(sent).toHaveLength(1)
    timer.touch()
    pass(2 * TICK_MS)
    timer.flush()
    expect(sent.at(-1).secs).toBe(10)
  })

  it('does not count a tab that is out of view', () => {
    const { timer, sent, pass, show } = setup()
    timer.touch()
    show(false)
    pass(30_000)
    timer.flush()
    expect(sent).toEqual([])
  })

  it('counts a long gap (a computer asleep) as only a few seconds', () => {
    const { timer, sent, advance } = setup()
    timer.touch()
    advance(8 * 3_600_000)
    timer.touch()
    timer.tick()
    timer.flush()
    expect(sent).toHaveLength(1)
    expect(sent[0].secs).toBeLessThanOrEqual(15)
  })

  it('hands the time to the page that was left when the page changes', () => {
    const { timer, sent, pass } = setup()
    timer.setPage('/items/dragon-bones')
    timer.touch()
    pass(20_000)
    timer.setPage('/planner/3')
    timer.touch()
    pass(10_000)
    timer.flush()
    expect(sent).toEqual([
      { secs: 20, page_path: '/items' },
      { secs: 10, page_path: '/planner' },
    ])
  })

  it('sends nothing for a moment shorter than a second', () => {
    const { timer, sent, advance } = setup()
    timer.touch()
    advance(400)
    timer.tick()
    timer.flush()
    expect(sent).toEqual([])
  })
})
