// Two players' years side by side (views/WrappedVersusView.vue): which numbers are compared, who is ahead on each, and who takes it.
import { formatXp } from '@/utils/osrsSkills'
import { dayLabel } from '@/utils/wrapped'
import { diffDays } from '@/utils/wrappedDates'

const whole = (n) => n.toLocaleString('en-US')

/**
 * { rows: [{ key, label, a: { value, text }, b, lead: 'a' | 'b' | '' }], score: { a, b }, winner: 'a' | 'b' | '' }.
 * a and b are Wrapped answers from the server. A number is only compared when both years have it: day by day figures need day by day history.
 */
export function compareYears(a, b) {
  const rows = []
  const add = (key, label, va, vb, text) => rows.push({ key, label, a: { value: va, text: text(va) }, b: { value: vb, text: text(vb) }, lead: va === vb ? '' : va > vb ? 'a' : 'b' })
  add('xp', 'XP gained', a.totalXp, b.totalXp, (n) => `+${formatXp(n)}`)
  add('levels', 'Levels gained', a.levelsGained, b.levelsGained, (n) => `+${whole(n)}`)
  const nines = [a.ninetyNines?.length || 0, b.ninetyNines?.length || 0]
  if (nines[0] || nines[1]) add('nines', 'New 99s', nines[0], nines[1], whole)
  if (a.daily && b.daily) {
    add('days', 'Days trained', a.activeDays, b.activeDays, whole)
    add('streak', 'Longest streak', a.streak.days, b.streak.days, (n) => `${whole(n)} ${n === 1 ? 'day' : 'days'}`)
  }
  if (a.bestDay && b.bestDay) add('day', 'Biggest day', a.bestDay.xp, b.bestDay.xp, (n) => `+${formatXp(n)}`)
  const score = { a: rows.filter((r) => r.lead === 'a').length, b: rows.filter((r) => r.lead === 'b').length }
  return { rows, score, winner: score.a === score.b ? '' : score.a > score.b ? 'a' : 'b' }
}

// A week's difference in where the two years start does not change much; more than that does.
const UNEVEN_DAYS = 14

/** A line saying so when the two years are counted from quite different days, else ''. */
export function unevenNote(a, b) {
  if (!a.from || !b.from || Math.abs(diffDays(a.from, b.from)) < UNEVEN_DAYS) return ''
  return `Not quite an even race: ${a.displayName} is counted from ${dayLabel(a.from)} and ${b.displayName} from ${dayLabel(b.from)}.`
}
