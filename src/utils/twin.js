// The account twin page (views/TwinView.vue): wording, the two circles and the race track. Pure, so it is easy to test.
import { formatXp } from '@/utils/osrsSkills'
import { AUTO_FAST, encodePlan } from '@/utils/planner'

/** A gap in days in words: "3 days", "5 months", "2.4 years". */
export function spanWords(days) {
  const d = Math.abs(Math.round(days))
  if (d < 120) return `${d} ${d === 1 ? 'day' : 'days'}`
  if (d < 730) return `${Math.round(d / 30.4)} months`
  return `${(d / 365).toFixed(1)} years`
}

/** How far the twin is from the player, as a short phrase: "41 days behind", "12 days ahead", or "in perfect step". */
export function lagPhrase(lag) {
  if (Math.abs(lag) <= 1) return 'in perfect step'
  return `${spanWords(lag)} ${lag > 0 ? 'behind' : 'ahead'}`
}

/**
 * Two play styles in a sentence. With personalities it names them ("khint is The Rooftop Resident, Settled is The Chef"); without, the plain styles
 * ("both are skillers"). you / twin are the names to use (or "You"); likeness is how much of the skill mix is the same (0 to 100), when known.
 */
export function styleSentence(a, b, you, twin, likeness = null) {
  if (!a || !b) return ''
  const mix = likeness == null ? '' : ` Their skill mixes overlap by ${Math.round(likeness)}%.`
  if (a.archetype && b.archetype) {
    if (a.archetype.key === b.archetype.key) return `${you} and ${twin} are the same kind of player: ${a.archetype.label}.${mix}`
    return `${you} ${you === 'You' ? 'are' : 'is'} ${a.archetype.label} and ${twin} is ${b.archetype.label}. The same growth curve, a different way of playing.${mix}`
  }
  if (a.key === b.key) return `${you} and ${twin} play the same way: both are ${a.label.toLowerCase()}s.${mix}`
  const be = you === 'You' ? 'are' : 'is'
  return `${you} ${be} a ${a.label.toLowerCase()} and ${twin} is a ${b.label.toLowerCase()}. The same growth curve, a different way of playing.${mix}`
}

/** The first 99 of each in a line, or '' when either has none yet. */
export function firstNinetyNineLine(first, you, twin) {
  if (!first?.a || !first?.b) return ''
  return first.a === first.b ? `Both got their first 99 in ${first.a}.` : `First 99s: ${you} in ${first.a}, ${twin} in ${first.b}.`
}

/** "3 Mar 2025". */
export const dateLabel = (ms) => new Date(ms).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

/** The path of the shaded middle of two equal circles (radius r, centres cx1 and cx2 on the line y = cy). */
export function lensPath(cx1, cx2, cy, r) {
  const d = Math.abs(cx2 - cx1)
  if (d >= 2 * r) return ''
  const h = Math.sqrt(r * r - (d / 2) ** 2)
  const mx = (cx1 + cx2) / 2
  const f = (n) => Math.round(n * 100) / 100
  return `M${f(mx)},${f(cy - h)} A${r},${r} 0 0 1 ${f(mx)},${f(cy + h)} A${r},${r} 0 0 1 ${f(mx)},${f(cy - h)} Z`
}

/** How far apart the two circles sit for a score: the closer the match, the more they overlap (identical twins are nearly one circle). */
export const circleGap = (score, r) => 2 * r * (1 - Math.min(100, Math.max(0, score)) / 100) * 0.92 + 6

/** Bits of confetti, each with where it lands, how it spins and when it goes: styles ready to put on an element. */
export function confettiPieces(count = 30, seed = 1) {
  let s = seed >>> 0 || 1
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  const colours = ['#f0c976', '#7cb869', '#ece4d3', '#d9af52', '#9fd18b']
  return Array.from({ length: count }, () => {
    const angle = rand() * Math.PI * 2
    const dist = 90 + rand() * 170
    return {
      '--dx': `${Math.round(Math.cos(angle) * dist)}px`,
      '--dy': `${Math.round(Math.sin(angle) * dist - 60)}px`,
      '--rot': `${Math.round(rand() * 720 - 360)}deg`,
      '--delay': `${Math.round(rand() * 120)}ms`,
      '--size': `${6 + Math.round(rand() * 6)}px`,
      background: colours[Math.floor(rand() * colours.length)],
    }
  })
}

const clamp01 = (n) => Math.min(1, Math.max(0, n))

// The XP a series had at time t, between the two readings either side of it.
function xpAt(series, t) {
  if (t <= series[0][0]) return series[0][1]
  for (let i = 1; i < series.length; i++) {
    const [t1, x1] = series[i]
    if (t <= t1) {
      const [t0, x0] = series[i - 1]
      return t1 > t0 ? x0 + ((t - t0) / (t1 - t0)) * (x1 - x0) : x1
    }
  }
  return series[series.length - 1][1]
}

const DAY = 86_400_000

/**
 * The race: both accounts run along a track from their first XP to their latest, on a log scale (so the early months are not squashed against the
 * start). `flags` are the XP marks along the track; `at(f)` says where each runner is, f of the way through (0 to 1). chart is { a, b }: [[ms, xp], ...] oldest first.
 * mode 'real': both on the real calendar, an account not tracked yet is missing (not zero). mode 'equal': both start on their own first tracked day, so an older
 * account has no head start. at(f) is { t, a, b, xpA, xpB, missA, missB }: t is ms in real mode and the days since the start in equal mode.
 */
export function raceTrack(chart, mode = 'real') {
  const { a, b } = chart
  if (!a || !b || a.length < 2 || b.length < 2) return null
  const equal = mode === 'equal'
  const startA = a[0][0]
  const startB = b[0][0]
  const endA = a[a.length - 1][0]
  const endB = b[b.length - 1][0]
  const t0 = equal ? 0 : Math.min(startA, startB)
  const t1 = equal ? Math.max(endA - startA, endB - startB) : Math.max(endA, endB)
  const lo = 300_000
  const top = Math.max(a[a.length - 1][1], b[b.length - 1][1])
  const hi = Math.max(top * 1.12, 3_000_000)
  const span = Math.log(hi) - Math.log(lo)
  const scale = (xp) => clamp01((Math.log(Math.max(xp, lo)) - Math.log(lo)) / span)
  const flags = []
  for (const v of [500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000, 2_000_000_000]) {
    const at = scale(v)
    if (v > lo && v < hi * 0.97 && at - (flags[flags.length - 1]?.at ?? -1) >= 0.13) flags.push({ label: formatXp(v), at, xp: v })
  }
  return {
    mode: equal ? 'equal' : 'real',
    t0,
    t1,
    flags,
    at: (f) => {
      const t = t0 + clamp01(f) * (t1 - t0)
      const ta = equal ? startA + t : t
      const tb = equal ? startB + t : t
      const missA = ta < startA
      const missB = tb < startB
      const xpA = missA ? 0 : xpAt(a, ta)
      const xpB = missB ? 0 : xpAt(b, tb)
      return { t, a: missA ? 0 : scale(xpA), b: missB ? 0 : scale(xpB), xpA, xpB, missA, missB }
    },
  }
}

/** Twins already revealed in this visit, so the scanning show plays once per pair and not every time you come back to the page. */
export const seenTwins = new Set()

/** The closeness steps, from a stranger up to an identical twin (the same as the server's, for the ladder on the page). */
export const TIER_STEPS = [
  { key: 'relatives', label: 'Relatives' },
  { key: 'cousins', label: 'Cousins' },
  { key: 'soulmates', label: 'Soulmates' },
  { key: 'longlost', label: 'Long-lost' },
  { key: 'identical', label: 'Identical' },
]

/** The page wording for each kind of match. */
export const KIND_COPY = {
  xp: { stamp: 'Twin found', label: 'XP twin' },
  skill: { stamp: 'Skill twin found', label: 'Skill twin' },
  evil: { stamp: 'Evil twin found', label: 'Evil twin' },
  future: { stamp: 'Future self found', label: 'Future self' },
}

/** A showdown value in words: days as a span, XP in short form, a balance as a percentage. */
export function roundValue(round, side) {
  const v = round[side]
  if (v == null) return '—'
  if (round.unit === 'days') return spanWords(v)
  if (round.unit === 'xp') return formatXp(Math.round(v))
  return `${Math.round(v * 10) / 10}%`
}

/** Who won the showdown, in a line with the score. you / twin are the names (or "You"). */
export function showdownLine(sd, you, twin) {
  if (!sd || !sd.scored) return 'Not enough shared history to hold a showdown yet.'
  const hi = Math.max(sd.score.a, sd.score.b)
  const lo = Math.min(sd.score.a, sd.score.b)
  if (sd.winner === 'tie') return `All square, ${sd.score.a} to ${sd.score.b}. Same journey, same strengths.`
  const winner = sd.winner === 'a' ? you : twin
  return `${winner} ${winner === 'You' ? 'take' : 'takes'} it ${hi} to ${lo}. Same journey, different strengths.`
}

/** The planner address for "follow my twin's path": the 99s the twin has and you do not yet, as goals. */
export function followPlan(follow, username) {
  if (!follow?.goals?.length) return null
  const params = encodePlan({ username, hoursPerDay: 2, goals: follow.goals.map((g) => ({ skill: g.skill, currentXp: g.currentXp, targetXp: g.targetXp, methodId: AUTO_FAST, customXpPerHour: 0 })), members: true })
  return { name: 'plannerNew', query: Object.fromEntries(params) }
}
