import { MAX_MEMBERS, NAME_MAX, NAME_MIN, cleanClanChat, cleanClanInput, cleanRsn, cleanWorld, plain } from './clans.js'

// Reading a Wise Old Man group so it can become a clan here. Everything is pure: the group arrives as the JSON Wise Old Man sends
// (https://docs.wiseoldman.net/api/groups/group-endpoints) and what comes out is safe to store: a clan name and description that pass the same
// rules as one typed by hand, and a list of RSNs with a role, with the ones that cannot be used listed as skipped with a reason.

/** The group number from what a leader pasted: a number, or a wiseoldman.net/groups/123 link. Null for anything else. */
export function parseGroupRef(text) {
  const t = String(text ?? '').trim()
  if (/^\d{1,9}$/.test(t)) return Number(t)
  const m = t.match(/^(?:https?:\/\/)?(?:www\.)?wiseoldman\.net\/groups\/(\d{1,9})(?:[/?#].*)?$/i)
  return m ? Number(m[1]) : null
}

const MOD_ROLES = new Set(['leader', 'administrator', 'moderator', 'owner', 'deputy_owner', 'admin', 'mod'])

/** Leaders, administrators and moderators become moderators here (the person importing is the owner); everyone else is a member. */
export const mapRole = (role) => (MOD_ROLES.has(String(role || '').toLowerCase()) ? 'mod' : 'member')

/**
 * { name, description, clanChat, homeworld, members: [{ rsn, role }], skipped: [{ name, reason }], total } from a group as Wise Old Man returns it.
 * Moderators come first, so they are the ones kept if the group is bigger than a clan may be. A name that is not a valid RSN, or is
 * listed twice, is skipped with a reason.
 */
export function cleanGroup(group) {
  const parsed = cleanClanInput({ name: group?.name, description: group?.description })
  let name = 'Imported clan'
  let description = ''
  if (parsed.ok) ({ name, description } = parsed.value)
  else {
    // A link in the description should not stop the import: keep the name on its own.
    const nameOnly = cleanClanInput({ name: group?.name, description: '' })
    if (nameOnly.ok) name = nameOnly.value.name
  }
  name = plain(name, NAME_MAX)
  if (name.length < NAME_MIN) name = 'Imported clan'

  const members = []
  const skipped = []
  const seen = new Set()
  const memberships = Array.isArray(group?.memberships) ? group.memberships : []
  for (const m of memberships) {
    const raw = m?.player?.displayName || m?.player?.username || ''
    const rsn = cleanRsn(raw)
    if (!rsn) {
      skipped.push({ name: plain(raw, 24) || '(no name)', reason: 'Not a valid RuneScape name' })
      continue
    }
    const key = rsn.toLowerCase()
    if (seen.has(key)) {
      skipped.push({ name: rsn, reason: 'Listed twice' })
      continue
    }
    seen.add(key)
    members.push({ rsn, role: mapRole(m?.role) })
  }
  members.sort((a, b) => Number(b.role === 'mod') - Number(a.role === 'mod'))
  if (members.length > MAX_MEMBERS) {
    for (const m of members.splice(MAX_MEMBERS)) skipped.push({ name: m.rsn, reason: `Over the ${MAX_MEMBERS} member limit` })
  }
  // Wise Old Man's clan chat and homeworld come along when they are valid here; a bad one is simply left out.
  return { name, description, clanChat: cleanClanChat(group?.clanChat) || '', homeworld: cleanWorld(group?.homeworld) || 0, members, skipped, total: memberships.length }
}
