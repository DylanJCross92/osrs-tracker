// How the owner's pages name a person: the player they have claimed first, then their email, then a short visitor id. Pure, so every
// page (the visitor list, funnels, who-opened-this-plan, the active-accounts list) names people the same way.

/** "Visitor 1a2b3c": the first six characters of a browser's random id. */
export const visitorName = (id) => `Visitor ${String(id).slice(0, 6)}`

/**
 * { label, sub } for one person. `players` are the names of the players they have claimed (verified claims), in the order to prefer.
 * label: the first player, else the email, else the visitor id (else "Account <id>"). sub: what else is known, shown small under the
 * label: the email (when a player is the label) and any further players ("also A, B · me@example.com"). Empty when there is nothing more.
 */
export function personLabel({ players = [], email = '', visitorId = '', accountId = null } = {}) {
  const names = (Array.isArray(players) ? players : []).filter((n) => typeof n === 'string' && n.trim())
  if (names.length) {
    const rest = names.slice(1)
    return { label: names[0], sub: [rest.length ? `also ${rest.join(', ')}` : '', email || ''].filter(Boolean).join(' · ') }
  }
  if (email) return { label: email, sub: '' }
  if (visitorId) return { label: visitorName(visitorId), sub: '' }
  return { label: accountId != null ? `Account ${accountId}` : '', sub: '' }
}
