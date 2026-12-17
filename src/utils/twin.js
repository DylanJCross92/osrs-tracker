// The account twin page (views/TwinView.vue): wording, the two circles and the race track. Pure, so it is easy to test.
import { formatXp } from '@/utils/osrsSkills'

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

/** Two play styles in a sentence: "Both are skillers." or "khint is a Skiller, Settled is a Fighter." you / twin are the names to use (or "You"). */
export function styleSentence(a, b, you, twin) {
  if (!a || !b) return ''
  if (a.key === b.key) return `${you} and ${twin} play the same way: both are ${a.label.toLowerCase()}s.`
  const be = you === 'You' ? 'are' : 'is'
  return `${you} ${be} a ${a.label.toLowerCase()} and ${twin} is a ${b.label.toLowerCase()}. The same growth curve, a different way of playing.`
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

/**
 * The race: both accounts run along a track from their first XP to their latest, on a log scale (so the early months are not squashed against the
 * start). `flags` are the XP marks along the track; `at(f)` says where each runner is, and what day it is, f of the way through the real time
 * the history covers (0 to 1). chart is { a, b }: [[ms, xp], ...] oldest first.
 */
export function raceTrack(chart) {
  const { a, b } = chart
  if (!a || !b || a.length < 2 || b.length < 2) return null
  const t0 = Math.min(a[0][0], b[0][0])
  const t1 = Math.max(a[a.length - 1][0], b[b.length - 1][0])
  const lo = 300_000
  const top = Math.max(a[a.length - 1][1], b[b.length - 1][1])
  const hi = Math.max(top * 1.12, 3_000_000)
  const span = Math.log(hi) - Math.log(lo)
  const scale = (xp) => clamp01((Math.log(Math.max(xp, lo)) - Math.log(lo)) / span)
  const flags = []
  for (const v of [500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000, 2_000_000_000]) {
    const at = scale(v)
    if (v > lo && v < hi * 0.97 && at - (flags[flags.length - 1]?.at ?? -1) >= 0.13) flags.push({ label: formatXp(v), at })
  }
  return {
    t0,
    t1,
    flags,
    at: (f) => {
      const t = t0 + clamp01(f) * (t1 - t0)
      return { t, a: scale(xpAt(a, t)), b: scale(xpAt(b, t)) }
    },
  }
}

/** Twins already revealed in this visit, so the scanning show plays once per pair and not every time you come back to the page. */
export const seenTwins = new Set()

/** The closeness steps, from a stranger up to an identical twin (the same as the server's, for the ladder on the page). */
export const TIER_STEPS = [
  { key: 'strangers', label: 'Strangers' },
  { key: 'cousins', label: 'Cousins' },
  { key: 'twins', label: 'Twins' },
  { key: 'identical', label: 'Identical twins' },
]
