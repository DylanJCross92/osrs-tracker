// The funnels report's numbers, worked out for reading. Pure, so it is easy to test.

export const FUNNEL_OPTIONS = [
  { value: 'registration', label: 'Registration' },
  { value: 'tracking', label: 'Tracking' },
  { value: 'planner', label: 'Planner' },
  { value: 'clans', label: 'Clans' },
  { value: 'training', label: 'Training pages' },
]

export const pctText = (p) => (p == null ? '–' : `${Number.isInteger(p) ? p : Math.round(p * 10) / 10}%`)

/**
 * The steps of one funnel as rows: each has its width as a share of the first step, and (from the second step on) what carried on from the
 * step before. `worst` marks the step where the most people were lost.
 */
export function stepRows(funnel) {
  const steps = funnel?.steps || []
  const top = steps[0]?.value || 0
  const width = (v) => (v && top ? Math.max(1.5, Math.min(100, (v / top) * 100)) : 0)
  return steps.map((s, i) => ({
    key: s.key,
    label: s.label,
    value: s.value,
    ofFirst: i ? s.ofFirst : 100,
    width: width(s.value),
    ghost: s.bypassed ? width(s.independent) : 0,
    skipped: s.bypassed ? { did: s.independent, without: s.bypassed } : null,
    drop: i ? { carried: s.ofPrevious, lost: s.lost, time: s.medianLabel || '', small: !!s.lowSample, worst: i === funnel.biggestDrop } : null,
  }))
}

/** One sentence about how far people got, and one about where they stopped. Empty when nobody has been recorded. */
export function funnelSummary(funnel) {
  const steps = funnel?.steps || []
  const first = steps[0]
  if (!first?.value) return null
  const last = steps[steps.length - 1]
  const worst = funnel.biggestDrop != null ? steps[funnel.biggestDrop] : null
  return {
    started: first.value,
    startLabel: first.label,
    finished: last.value,
    finishLabel: last.label,
    finishedPct: ((p) => (p >= 10 ? Math.round(p) : Math.round(p * 10) / 10))((last.value / first.value) * 100),
    worst: worst ? { from: steps[funnel.biggestDrop - 1].label, to: worst.label, lost: worst.lost, lostPct: Math.round(100 - (worst.ofPrevious || 0)) } : null,
  }
}

/** What stands out: the notes for everyone and those for this funnel (the biggest drop is already in a sentence of its own). The funnel's own name in front of a title is dropped, the page says which it is. */
export const insightsFor = (insights, key, label = '') =>
  (insights || [])
    .filter((i) => (!i.funnel || i.funnel === key) && i.kind !== 'drop')
    .map((i) => {
      if (!label || !i.title.startsWith(`${label}: `)) return i
      const title = i.title.slice(label.length + 2)
      return { ...i, title: title.charAt(0).toUpperCase() + title.slice(1) }
    })

/** The details of a step that are kept out of sight until it is hovered. */
export function stepTitle(r) {
  const parts = [`${r.label}: ${r.value.toLocaleString('en-US')} people`]
  if (r.drop) parts.push(`${r.drop.lost.toLocaleString('en-US')} lost since the step before${r.drop.time ? `, typically ${r.drop.time} later` : ''}${r.drop.small ? ' (small sample)' : ''}`)
  if (r.skipped) parts.push(`${r.skipped.did.toLocaleString('en-US')} did this at any point, ${r.skipped.without.toLocaleString('en-US')} of them without the steps before`)
  return parts.join('. ')
}
