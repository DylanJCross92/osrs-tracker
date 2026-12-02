// How a player's competition record reads on their profile: places in words, the line under each badge and the chip in the profile header.
// The record itself comes from the server (see server/src/utils/competitionRecord.js).

/** 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 11 -> "11th", 22 -> "22nd". */
export function ordinal(n) {
  const v = Math.abs(Number(n)) % 100
  const suffix = v >= 11 && v <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[v % 10] || 'th'
  return `${n}${suffix}`
}

/** "1st of 12", or '' when they have not placed. */
export function bestFinishText(best) {
  return best ? `${ordinal(best.rank)} of ${best.of}` : ''
}

/** The small line under a badge: how many times it was won, or what it takes (with how far along they are). */
export function badgeNote(a) {
  if (a.earned) {
    const times = a.key === 'played' || a.key === 'streak' ? '' : a.count > 1 ? `${a.count} times` : 'Earned'
    const more = a.next ? `${a.count} of ${a.next} for the next` : ''
    return [times, more].filter(Boolean).join(' · ') || 'Earned'
  }
  if (a.next) return `${a.description} (${a.count} of ${a.next})`
  return a.description
}

/** True when there is anything worth showing: at least one competition finished. */
export const hasCompeted = (record) => Boolean(record && record.played > 0)

/** The header chip: "3 competition wins", or nothing before a first win. */
export function winsChip(record) {
  const n = Number(record?.wins) || 0
  if (n < 1) return null
  return { text: `${n.toLocaleString('en-US')} competition ${n === 1 ? 'win' : 'wins'}`, hint: record.weeklyWins ? `${record.weeklyWins} of them in the TickGains weekly race` : 'Competitions won against other players' }
}
