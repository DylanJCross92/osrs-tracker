// A claim that was started from trying a theme on, remembered in this browser: claims are checked by hand and can take days, and signing up
// leaves the page in between. { '<lowercase name>': { theme: key or '', at } }
const KEY = 'tickgains:theme-try-claim'
const KEEP_MS = 30 * 86_400_000

const lower = (name) => String(name || '').toLowerCase()

function read(now) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}')
    return Object.fromEntries(Object.entries(all).filter(([, v]) => now - v?.at < KEEP_MS))
  } catch {
    return {}
  }
}
function write(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Storage unavailable: the theme just has to be picked again once the profile is theirs.
  }
}

/** `theme` is the one to put on once the profile is theirs, or '' when they had none they could keep. */
export function rememberTryClaim(name, theme = '', now = Date.now()) {
  write({ ...read(now), [lower(name)]: { theme, at: now } })
}

/** { theme, at } for a claim that came from a try-on, or null. */
export const tryClaim = (name, now = Date.now()) => read(now)[lower(name)] || null

export function forgetTryClaim(name, now = Date.now()) {
  const all = read(now)
  delete all[lower(name)]
  write(all)
}
