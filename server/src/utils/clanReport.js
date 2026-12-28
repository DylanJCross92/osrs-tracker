// The member report leaders see: who has gone quiet, who is new and who has been around a while. Pure helpers (no database) so they can be tested.
const DAY = 86_400_000
/** How far back TickGains looks for the last time someone gained XP. Further back than this reads as "90+ days". */
export const QUIET_WINDOW_DAYS = 90
export const NEW_MEMBER_DAYS = 14

const daysBetween = (from, now) => Math.max(0, Math.floor((now - new Date(from).getTime()) / DAY))

/**
 * One member as the report shows them. `row` has joinedAt, firstTrackedAt (the oldest hiscores check kept) and lastGainAt (the last time their total XP went up,
 * within the window). quietDays is how long since XP last went up; quietAtLeast says that number is a floor (they have not gained since the window or since
 * tracking began, so it could be longer). Both are null for someone TickGains has no hiscores for yet.
 */
export function shapeReportMember(row, now = Date.now()) {
  let quietDays = null
  let quietAtLeast = false
  if (row.lastGainAt) quietDays = daysBetween(row.lastGainAt, now)
  else if (row.firstTrackedAt) {
    const tracked = daysBetween(row.firstTrackedAt, now)
    quietDays = Math.min(tracked, QUIET_WINDOW_DAYS)
    quietAtLeast = true
  }
  return {
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    isOwner: Boolean(row.isOwner),
    rankTitle: row.rankTitle || '',
    joinedAt: row.joinedAt,
    daysInClan: daysBetween(row.joinedAt, now),
    overallLevel: row.overallLevel ?? null,
    ehp: row.ehp ?? null,
    lastGainAt: row.lastGainAt || null,
    quietDays,
    quietAtLeast,
  }
}

/** Headline numbers: how many members, how many gained XP in the last 7 days, how many have been quiet for 30 days or more, how many joined lately. */
export function summarizeReport(members) {
  return {
    total: members.length,
    activeWeek: members.filter((m) => m.quietDays != null && !m.quietAtLeast && m.quietDays < 7).length,
    quiet30: members.filter((m) => m.quietDays != null && m.quietDays >= 30).length,
    untracked: members.filter((m) => m.quietDays == null).length,
    newMembers: members.filter((m) => m.daysInClan < NEW_MEMBER_DAYS).length,
  }
}
