// The lines typed in the planner's search that were turned into a plan ("93 ranged", "99 mining, 80 slayer"), newest first, kept in this browser so
// the same plan is one click away next time. Kept apart from the pieces synced to an account: it is only a shortcut.
const KEY = 'tickgains-planner-recent-lines-v1'
export const MAX_RECENT_LINES = 6
const MAX_LENGTH = 120

export function readRecentLines() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x.trim()).slice(0, MAX_RECENT_LINES) : []
  } catch {
    return []
  }
}

/** Puts a line first (the same line typed with other capitals or spacing replaces the old one). Returns the new list. */
export function rememberLine(line) {
  const text = String(line || '').replace(/\s+/g, ' ').trim()
  if (!text || text.length > MAX_LENGTH) return readRecentLines()
  const next = [text, ...readRecentLines().filter((x) => x.toLowerCase() !== text.toLowerCase())].slice(0, MAX_RECENT_LINES)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable: the shortcut is lost, which is harmless */
  }
  return next
}

export function forgetLine(line) {
  const next = readRecentLines().filter((x) => x !== line)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  return next
}
