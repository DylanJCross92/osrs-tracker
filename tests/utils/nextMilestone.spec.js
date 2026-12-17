import { describe, expect, it } from 'vitest'
import { nextMilestone } from '@/utils/builds'

describe('the next milestone of a skill', () => {
  it('is the next step up, a build limit, or nothing once there', () => {
    expect(nextMilestone(1)).toBe(30)
    expect(nextMilestone(30)).toBe(40)
    expect(nextMilestone(91)).toBe(99)
    expect(nextMilestone(99)).toBe(null)
    expect(nextMilestone(112)).toBe(null)
    expect(nextMilestone(40, 45)).toBe(45)
    expect(nextMilestone(45, 45)).toBe(null)
  })
})
