// Searching visitors by what they did (admin Statistics > Visitors). The server picks the people (see searchVisitors in events.service.js); this marks
// the matching steps in the journey that is open. Both read a step the same way: every word typed has to be somewhere in that one step.
const LABELS = { spa_page_view: 'viewed page ', login: 'signed in ', session_resumed: 'came back (still signed in) ' }

export const searchWords = (query) => String(query || '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)

export function stepMatches(event, words) {
  if (!words.length) return false
  const props = Object.entries(event?.props || {}).map(([k, v]) => `${k} ${k.replace(/_/g, ' ')}: ${v}`)
  const name = String(event?.name || '')
  const text = `${LABELS[name] || ''}${name} ${name.replace(/_/g, ' ')} ${props.join(' ')}`.toLowerCase()
  return words.every((w) => text.includes(w))
}
