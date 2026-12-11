import { describe, expect, it } from 'vitest'
import { isWinter } from '@/utils/winter'

describe('winter', () => {
  it('runs from 1 December to 5 January', () => {
    const days = { '2026-11-30': false, '2026-12-01': true, '2026-12-31': true, '2027-01-01': true, '2027-01-05': true, '2027-01-06': false, '2027-06-15': false, '2027-12-10': true }
    for (const [day, winter] of Object.entries(days)) expect([day, isWinter(new Date(`${day}T12:00:00Z`))]).toEqual([day, winter])
  })
})
