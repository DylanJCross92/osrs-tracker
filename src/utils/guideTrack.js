// The training pages' own steps (seen, calculator used, player loaded, planner opened), for the admin "Training pages" funnel. Each counts once per
// visit and page, carries the kind of page, the skill and method, the kind of device and where the visit first came from, and nothing about who it is.
import { track } from '@/utils/analytics'

const ARRIVAL_KEY = 'tickgains-arrival'
const seen = new Set()

/** Keeps where this visit came from (the first one wins), so it is still known after moving on to the planner. */
export function rememberArrival(source) {
  try {
    if (source && !sessionStorage.getItem(ARRIVAL_KEY)) sessionStorage.setItem(ARRIVAL_KEY, source)
  } catch {
    /* storage unavailable */
  }
}
export function arrivalSource() {
  try {
    return sessionStorage.getItem(ARRIVAL_KEY) || 'direct'
  } catch {
    return 'direct'
  }
}

export const deviceKind = (width = typeof window === 'undefined' ? 1280 : window.innerWidth) => (width < 600 ? 'phone' : width < 1000 ? 'tablet' : 'desktop')

/** step: 'view' | 'calc_used' | 'account_loaded' | 'planner_open'. template: 'method' | 'skill' | 'directory' | 'calculator' | 'goal' | 'plan' | 'plans' | 'ranking' | 'comparison' | 'comparisons' | 'xptable' | 'afk' | 'money'. */
export function trackGuide(step, { template, skill = '', method = '' }) {
  const key = `${step}|${template}|${skill}|${method}`
  if (seen.has(key)) return
  seen.add(key)
  track(`guide_${step}`, { template, skill, method_id: method, source: arrivalSource(), device: deviceKind() })
}
/** Forgets what was counted (tests). */
export function resetGuideTracking() {
  seen.clear()
}
