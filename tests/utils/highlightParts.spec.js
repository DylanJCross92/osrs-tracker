import { describe, expect, it } from 'vitest'
import { highlightParts } from '@/utils/trackerSuggestions'

describe('highlightParts', () => {
  it('marks the stressed phrases and keeps the rest', () => {
    const parts = highlightParts("Opens Giants' Foundry (bronze / iron) and 4 other methods in the planner, gives 6K XP.", ["Giants' Foundry (bronze / iron)", '4 other methods', '6K XP'])
    expect(parts.filter((p) => p.b).map((p) => p.t)).toEqual(["Giants' Foundry (bronze / iron)", '4 other methods', '6K XP'])
    expect(parts.map((p) => p.t).join('')).toBe("Opens Giants' Foundry (bronze / iron) and 4 other methods in the planner, gives 6K XP.")
  })
  it('returns one plain piece with nothing to stress', () => {
    expect(highlightParts('Hello', [])).toEqual([{ t: 'Hello', b: false }])
  })
})
