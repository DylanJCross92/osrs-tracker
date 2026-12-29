import { describe, expect, it } from 'vitest'
import { processRole, runsJobs, runsWeb } from '../../server/src/utils/role.js'

describe('which part of the site a process runs', () => {
  it('does everything by default, and for a value it does not know', () => {
    expect(processRole({})).toBe('all')
    expect(processRole({ TICKGAINS_ROLE: '' })).toBe('all')
    expect(processRole({ TICKGAINS_ROLE: 'banana' })).toBe('all')
    expect([runsWeb('all'), runsJobs('all')]).toEqual([true, true])
  })
  it('a web process answers visitors and runs no jobs', () => {
    expect(processRole({ TICKGAINS_ROLE: ' Web ' })).toBe('web')
    expect([runsWeb('web'), runsJobs('web')]).toEqual([true, false])
  })
  it('a worker runs the jobs and answers no visitors', () => {
    expect(processRole({ TICKGAINS_ROLE: 'worker' })).toBe('worker')
    expect([runsWeb('worker'), runsJobs('worker')]).toEqual([false, true])
  })
})
