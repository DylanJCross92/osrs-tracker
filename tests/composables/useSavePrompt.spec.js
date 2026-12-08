// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { QUIET_DAYS, offerAccountAfterSave, shouldAsk } from '@/composables/useSavePrompt'
import { closeSignInPrompt, signInPrompt } from '@/composables/useSignInPrompt'

describe('account prompt after saving a plan', () => {
  beforeEach(() => {
    localStorage.clear()
    closeSignInPrompt()
  })

  it('asks when never asked, and stays quiet for a month after', () => {
    const now = Date.UTC(2026, 11, 1)
    expect(shouldAsk(null, now)).toBe(true)
    expect(shouldAsk(now - 86_400_000, now)).toBe(false)
    expect(shouldAsk(now - (QUIET_DAYS - 1) * 86_400_000, now)).toBe(false)
    expect(shouldAsk(now - (QUIET_DAYS + 1) * 86_400_000, now)).toBe(true)
  })

  it('opens the sign-in window once, naming the plan and where to come back to', () => {
    expect(offerAccountAfterSave({ planName: 'My plan', next: '/planner/abc' })).toBe(true)
    expect(signInPrompt.open).toBe(true)
    expect(signInPrompt.text).toContain('My plan')
    expect(signInPrompt.next).toBe('/planner/abc')
    closeSignInPrompt()
    expect(offerAccountAfterSave({ planName: 'Another', next: '/planner/def' })).toBe(false)
    expect(signInPrompt.open).toBe(false)
  })
})
