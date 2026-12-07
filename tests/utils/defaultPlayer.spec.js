import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetManualPlayer, manualPlayer, markProfileSwitch, rememberManualPlayer } from '@/utils/defaultPlayer'

// A name box starts with the selected profile; a name typed in it is kept until the next profile switch.
describe('the name a box starts with', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-06T10:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('is nothing typed until someone types a name, then that name for that box only', () => {
    expect(manualPlayer('planner')).toBe('')
    rememberManualPlayer('planner', ' Other Guy ')
    expect(manualPlayer('planner')).toBe('Other Guy')
    expect(manualPlayer('calculator')).toBe('')
  })

  it('is forgotten when another profile is selected, but a name typed after the switch stays', () => {
    rememberManualPlayer('planner', 'Other Guy')
    vi.setSystemTime(new Date('2026-12-06T10:05:00Z'))
    markProfileSwitch()
    expect(manualPlayer('planner')).toBe('')
    vi.setSystemTime(new Date('2026-12-06T10:06:00Z'))
    rememberManualPlayer('planner', 'Another')
    expect(manualPlayer('planner')).toBe('Another')
  })

  it('can be dropped, and ignores empty names', () => {
    rememberManualPlayer('planner', '   ')
    expect(manualPlayer('planner')).toBe('')
    rememberManualPlayer('planner', 'x')
    forgetManualPlayer('planner')
    expect(manualPlayer('planner')).toBe('')
  })
})
