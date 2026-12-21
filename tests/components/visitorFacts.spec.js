import { describe, expect, it } from 'vitest'
import { activityLevel, cameFromShort, visitorFacts } from '@/components/admin/stats/home/visitorFacts'

describe('visitor facts', () => {
  it('names how active a visitor is from their steps', () => {
    expect([0, 4, 5, 24, 25, 99, 100].map(activityLevel)).toEqual(['Just looking', 'Just looking', 'Browsing', 'Browsing', 'Active', 'Active', 'Very active'])
  })

  it('shortens where they came from', () => {
    expect(cameFromShort('Came from Reddit')).toBe('Reddit')
    expect(cameFromShort('Came directly')).toBe('Directly')
    expect(cameFromShort('Came through a plan link (x)')).toBe('Through a plan link (x)')
    expect(cameFromShort('')).toBe('')
  })

  it('falls back to what is known when there is no time or action to show', () => {
    const facts = visitorFacts({ events: 3, areas: [{ area: 'planner', n: 3 }], time: [], did: [], lastArea: 'planner', latest: null })
    expect(facts.map((f) => f.text)).toEqual(['Not recorded', 'Account Planner \u00b7 3 views', 'Last on Account Planner', '3 steps'])
  })
})
