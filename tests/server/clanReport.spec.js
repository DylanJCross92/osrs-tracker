import { describe, it, expect } from 'vitest'
import { NEW_MEMBER_DAYS, QUIET_WINDOW_DAYS, shapeReportMember, summarizeReport } from '../../server/src/utils/clanReport.js'

const NOW = new Date('2026-12-27T12:00:00Z').getTime()
const daysAgo = (d) => new Date(NOW - d * 86_400_000).toISOString()
const base = { username: 'zezima', displayName: 'Zezima', role: 'member', joinedAt: daysAgo(200) }

describe('the leaders\' member report', () => {
  it('says how long since XP last went up', () => {
    const m = shapeReportMember({ ...base, firstTrackedAt: daysAgo(300), lastGainAt: daysAgo(41) }, NOW)
    expect(m).toMatchObject({ quietDays: 41, quietAtLeast: false, daysInClan: 200 })
  })
  it('gives a floor when there was no gain in the window', () => {
    expect(shapeReportMember({ ...base, firstTrackedAt: daysAgo(300), lastGainAt: null }, NOW)).toMatchObject({ quietDays: QUIET_WINDOW_DAYS, quietAtLeast: true })
  })
  it('does not claim longer than it has been tracking someone', () => {
    expect(shapeReportMember({ ...base, firstTrackedAt: daysAgo(12), lastGainAt: null }, NOW)).toMatchObject({ quietDays: 12, quietAtLeast: true })
  })
  it('leaves people with no hiscores yet unmeasured', () => {
    expect(shapeReportMember({ ...base, firstTrackedAt: null, lastGainAt: null }, NOW)).toMatchObject({ quietDays: null, quietAtLeast: false })
  })
  it('counts the headline numbers', () => {
    const rows = [
      { ...base, username: 'a', firstTrackedAt: daysAgo(300), lastGainAt: daysAgo(1) },
      { ...base, username: 'b', firstTrackedAt: daysAgo(300), lastGainAt: daysAgo(45) },
      { ...base, username: 'c', firstTrackedAt: daysAgo(300), lastGainAt: null },
      { ...base, username: 'd', joinedAt: daysAgo(NEW_MEMBER_DAYS - 1), firstTrackedAt: daysAgo(3), lastGainAt: daysAgo(2) },
      { ...base, username: 'e', firstTrackedAt: null, lastGainAt: null },
    ].map((r) => shapeReportMember(r, NOW))
    expect(summarizeReport(rows)).toEqual({ total: 5, activeWeek: 2, quiet30: 2, untracked: 1, newMembers: 1 })
  })
})
