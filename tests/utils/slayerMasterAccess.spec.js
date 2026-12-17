import { describe, expect, it } from 'vitest'
import { getMethod } from '@/data/trainingMethods'
import { requirementsFor } from '@/data/methodRequirements'
import { blockedMethodIds, methodAvailability } from '@/utils/requirements'

describe('Slayer tasks are open to anyone', () => {
  it('never counts a Slayer master as a missing requirement', () => {
    const method = getMethod('slayer-tasks')
    expect(requirementsFor(method).every((r) => r.kind === 'note')).toBe(true)
    const ctx = { levels: { Slayer: 1 }, confirmations: {} }
    expect(methodAvailability(method, ctx).state).toBe('available')
    expect(blockedMethodIds([method], ctx)).toEqual([])
  })
})
