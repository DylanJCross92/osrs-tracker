// How someone came to the site just before they got a player tracked, for the badge on the admin's recently tracked list.
// The first page of a visit records `source` (the kind of place, see SOURCE_LABELS in shareStats.js) and, when the link was one a person
// shared from the site, `link_kind`.
import { SOURCE_LABELS } from './shareStats.js'

// Search engines and the AI assistants that send people from an answer: people who went looking for something.
const ORGANIC = new Set(['google', 'bing', 'duckduckgo', 'chatgpt', 'perplexity', 'claude', 'gemini', 'copilot'])

/**
 * { kind: 'direct' | 'organic' | 'referred', detail } for a visit's first page, or null when nothing was kept about it.
 * A shared link counts as referred (the detail says it was shared); so does any other site that sent them.
 */
export function originOf({ source, linkKind } = {}) {
  if (linkKind) return { kind: 'referred', detail: 'Opened a shared link' }
  if (!source) return null
  if (source === 'direct') return { kind: 'direct', detail: 'Typed the address, used a bookmark or an app' }
  const label = SOURCE_LABELS[source] || 'another site'
  return ORGANIC.has(source) ? { kind: 'organic', detail: `Found us through ${label}` } : { kind: 'referred', detail: `Sent by ${label}` }
}
