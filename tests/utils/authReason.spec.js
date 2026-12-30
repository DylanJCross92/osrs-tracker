import { describe, expect, it } from 'vitest'
import { reasonForNext } from '@/utils/authReason'

describe('why the log-in page says an account is needed', () => {
  it('tells someone headed for the RuneLite sync key what to do', () => {
    expect(reasonForNext('/account?tab=runelite')).toMatch(/sync key.*RuneLite plugin/)
    expect(reasonForNext('/account?tab=runelite&character=3')).toMatch(/sync key/)
  })
  it('names the account for other account pages, and speaks generally for the rest', () => {
    expect(reasonForNext('/account')).toBe('Log in to open your account.')
    expect(reasonForNext('/account?tab=discord')).toBe('Log in to open your account.')
    expect(reasonForNext('/planner/new')).toBe('You need to be logged in to open that page.')
  })
  it('says nothing when there is no page to go to, or it points off the site', () => {
    expect(reasonForNext('')).toBe('')
    expect(reasonForNext(undefined)).toBe('')
    expect(reasonForNext('//example.com')).toBe('')
    expect(reasonForNext('https://example.com')).toBe('')
  })
})
