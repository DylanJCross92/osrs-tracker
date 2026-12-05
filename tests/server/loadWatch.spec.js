import { describe, it, expect } from 'vitest'
import { EventEmitter } from 'node:events'
import { createLoadWatch, pathKind, safePath } from '../../server/src/utils/loadWatch.js'

function setup({ cores = 0 } = {}) {
  let at = 0
  const lines = []
  // `cores` is how much of a processor the server has been using since the last reading.
  let since = 0
  const watch = createLoadWatch({
    log: (line) => lines.push(line),
    now: () => at,
    cpuUsage: (prev) => {
      if (!prev) return (since = at), { user: 0, system: 0 }
      return { user: (at - since) * 1000 * cores, system: 0 }
    },
    cpuLimit: 0.5,
  })
  const ask = (url) => {
    const res = Object.assign(new EventEmitter(), { statusCode: 200, writableFinished: true })
    watch.middleware({ method: 'GET', originalUrl: url }, res, () => {})
    return res
  }
  // Time passing normally: the half-second tick arrives on time.
  const pass = (ms) => {
    for (let t = 0; t < ms; t += 500) {
      at += 500
      watch.tick()
    }
  }
  return { watch, lines, ask, pass, jump: (ms) => (at += ms) }
}

describe('what the log says about an address', () => {
  it('leaves out query strings and invite codes', () => {
    expect(safePath('/unsubscribe?token=abc123')).toBe('/unsubscribe')
    expect(safePath('/api/clans/invite/k3Fh9/image.png')).toBe('/api/clans/invite/:code/image.png')
    expect(safePath('/plans/shared/Xk29sLqP0aZbT4mnQ7')).toBe('/plans/shared/:code')
    expect(safePath('/player/oo%20Jake')).toBe('/player/oo%20Jake')
    expect(safePath('/assets/PlannerView-DoUTADOo.js')).toBe('/assets/PlannerView-DoUTADOo.js')
  })

  it('counts every player page as one kind', () => {
    expect(pathKind('/player/Zezima')).toBe('/player/:name')
    expect(pathKind('/api/players/Zezima/records/biggest-day/image.png')).toBe('/api/players/:name/records/biggest-day/image.png')
    expect(pathKind('/api/players/12/snapshots')).toBe('/api/players/:id/snapshots')
    expect(pathKind('/api/players/top-week')).toBe('/api/players/top-week')
  })
})

describe('watching for a slow server', () => {
  it('says nothing while all is well', () => {
    const { lines, ask, pass } = setup({ cores: 0.1 })
    ask('/api/home').emit('close')
    pass(30_000)
    expect(lines).toEqual([])
  })

  it('names a slow request, and says when the visitor gave up', () => {
    const { lines, ask, jump } = setup()
    const slow = ask('/api/players/top-week')
    const left = ask('/api/home')
    jump(4000)
    slow.emit('close')
    left.writableFinished = false
    left.emit('close')
    expect(lines).toEqual(['[slow] 4.0s GET /api/players/top-week 200', '[slow] 4.0s GET /api/home (the visitor gave up)'])
  })

  it('names what was in hand when everything froze, even if it has finished by then', () => {
    const { watch, lines, ask, jump } = setup()
    const picture = ask('/api/players/Lynx/card.png')
    jump(2500)
    picture.emit('close')
    watch.tick()
    expect(lines).toEqual(['[freeze] nothing else could run for 2.0s. In hand: GET /api/players/Lynx/card.png (2.5s)'])
  })

  it('sums up what was coming in while the processor was at its limit', () => {
    const { lines, ask, pass } = setup({ cores: 0.5 })
    ask('/player/Lynx').emit('close')
    ask('/player/Zezima').emit('close')
    ask('/api/players/Lynx/card.png')
    pass(10_000)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('[busy] processor at 100% for 10.0s. 3 new requests')
    expect(lines[0]).toContain('GET /player/:name ×2')
    expect(lines[0]).toContain('In hand: GET /api/players/Lynx/card.png (10.0s)')
  })
})
