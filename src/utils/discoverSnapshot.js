// The top of Discover as this browser last saw it, so a return visit shows it at once while fresh figures are fetched.
// Only public figures, and the name whose rank card was shown.
const KEY = 'tickgains:discover-top'
const MAX_AGE_MS = 12 * 3600_000

export function readTop() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved && Date.now() - saved.at < MAX_AGE_MS ? saved : {}
  } catch {
    return {}
  }
}

export function saveTop(parts) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readTop(), ...parts, at: Date.now() }))
  } catch {
    /* storage full or off: the next visit just waits for the network */
  }
}
