import { formatXp } from '@/utils/osrsSkills'

// Words for a clan's Activity tab: how a record's value and date read, and how long ago something happened.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2026-12-24" as "Dec 24". */
export function dayLabel(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''))
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}` : ''
}

/** The record's value with its unit: "1.08M XP", "44 days", "3 wins". */
export function recordValueText(r) {
  const n = r.value
  switch (r.unit) {
    case 'xp':
      return `${formatXp(n)} XP`
    case 'days':
      return `${n} ${n === 1 ? 'day' : 'days'}`
    case 'wins':
      return `${n} ${n === 1 ? 'win' : 'wins'}`
    case 'skills':
      return `${n} ${n === 1 ? 'skill' : 'skills'} at 99`
    case 'players':
      return `${n} players`
    default:
      return String(n)
  }
}

/** When it was set: "Dec 24", "Dec 11 to Dec 17", or '' when there is no date. */
export function recordWhen(r) {
  const a = dayLabel(r.start)
  const b = dayLabel(r.end)
  if (!a && !b) return ''
  return a && b && a !== b ? `${a} to ${b}` : a || b
}

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago". */
export function agoText(d, now = Date.now()) {
  const mins = Math.max(Math.floor((now - new Date(d).getTime()) / 60_000), 0)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
