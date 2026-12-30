import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_RECENT_LINES, forgetLine, readRecentLines, rememberLine } from '@/utils/recentPlans'

describe('recent planner lines', () => {
  beforeEach(() => localStorage.clear())

  it('keeps the newest first and moves a repeat to the front, whatever its capitals or spacing', () => {
    rememberLine('93 ranged')
    rememberLine('99 mining,  80 slayer')
    expect(rememberLine('93 RANGED')).toEqual(['93 RANGED', '99 mining, 80 slayer'])
    expect(readRecentLines()).toEqual(['93 RANGED', '99 mining, 80 slayer'])
  })

  it('keeps only the latest few, and ignores empty or very long lines', () => {
    for (let i = 1; i <= MAX_RECENT_LINES + 3; i++) rememberLine(`${i} ranged`)
    expect(readRecentLines()).toHaveLength(MAX_RECENT_LINES)
    expect(readRecentLines()[0]).toBe(`${MAX_RECENT_LINES + 3} ranged`)
    rememberLine('   ')
    rememberLine('x'.repeat(500))
    expect(readRecentLines()).toHaveLength(MAX_RECENT_LINES)
  })

  it('forgets a line, and copes with storage that holds something else', () => {
    rememberLine('93 ranged')
    expect(forgetLine('93 ranged')).toEqual([])
    localStorage.setItem('tickgains-planner-recent-lines-v1', '{"not":"a list"}')
    expect(readRecentLines()).toEqual([])
    localStorage.setItem('tickgains-planner-recent-lines-v1', 'not json')
    expect(readRecentLines()).toEqual([])
  })
})
