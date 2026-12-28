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

// --- what else comes with a group -------------------------------------------------------------------------------------------------

const MAX_LINK = 200
// Each link has to be on the site it is for (the website can be anywhere). All are https, with no sign-in part, and shown as plain links.
const LINK_HOSTS = {
  website: null,
  discord: ['discord.gg', 'discord.com', 'discordapp.com'],
  twitter: ['twitter.com', 'x.com'],
  youtube: ['youtube.com', 'youtu.be'],
  twitch: ['twitch.tv'],
}
const hostIn = (host, list) => list.some((h) => host === h || host.endsWith(`.${h}`))

/** A link as a clean https address for one kind of link, or '' when it is not one. */
export function cleanLink(kind, value) {
  if (typeof value !== 'string' || !(kind in LINK_HOSTS)) return ''
  const text = value.trim()
  if (!text || text.length > MAX_LINK || /[\u0000-\u001f\u007f\s]/.test(text)) return ''
  let url
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
  } catch {
    return ''
  }
  const host = url.hostname.toLowerCase()
  if (url.protocol !== 'https:' || url.username || url.password || !host.includes('.') || /^[\d.]+$/.test(host) || url.port) return ''
  if (LINK_HOSTS[kind] && !hostIn(host, LINK_HOSTS[kind])) return ''
  return url.href.length <= MAX_LINK ? url.href : ''
}

/** { website, discord, twitter, youtube, twitch } from a group's social links, with only the valid ones. */
export function cleanLinks(social) {
  const out = {}
  for (const kind of Object.keys(LINK_HOSTS)) {
    const link = cleanLink(kind, social?.[kind])
    if (link) out[kind] = link
  }
  return out
}

const OSRS_START = Date.UTC(2013, 1, 22)
/** An ISO date from Wise Old Man as one that can be stored: a real one, after the game began and not in the future. Else null. */
export function cleanDate(value, now = Date.now()) {
  if (typeof value !== 'string') return null
  const t = Date.parse(value)
  return Number.isFinite(t) && t >= OSRS_START && t <= now + 86_400_000 ? new Date(t).toISOString() : null
}

/** A rank like "deputy_owner" as "Deputy owner". Plain members have none; anything that is not a rank name is left out. */
export function rankTitle(role) {
  const text = String(role ?? '').trim().toLowerCase()
  if (!text || text === 'member' || !/^[a-z][a-z_ -]{0,29}$/.test(text)) return ''
  const spaced = text.replace(/[_-]+/g, ' ').trim()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const ACCOUNT_TYPES = new Set(['regular', 'ironman', 'hardcore', 'ultimate', 'fresh_start'])
const BUILDS = new Set(['main', 'f2p', 'f2p_lvl3', 'lvl3', 'zerker', 'def1', 'hp10'])
/** An efficiency figure (hours) rounded to one decimal, or null when it is missing or not sensible. */
const hours = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1_000_000 ? Math.round(v * 10) / 10 : null)

const MOD_ROLES = new Set(['leader', 'administrator', 'moderator', 'owner', 'deputy_owner', 'admin', 'mod'])

/** Leaders, administrators and moderators become moderators here (the person importing is the owner); everyone else is a member. */
export const mapRole = (role) => (MOD_ROLES.has(String(role || '').toLowerCase()) ? 'mod' : 'member')

// A name as the group and the players table might each spell it: case, spaces, underscores and hyphens all mean the same RSN.
const nameKey = (n) => String(n ?? '').toLowerCase().replace(/[_\-\s]+/g, ' ').trim()

/**
 * Whether the person importing may import this group: one of the players their account has claimed has to be a leader, administrator or moderator
 * of it on Wise Old Man. `claimed` is [{ username, displayName }]; `group` is the cleaned group. Returns
 * { allowed, reason: null | 'claim' | 'role', as: the group member they import as, memberOf: names of theirs that are only ordinary members, leaders: up to 8 leader names }.
 */
export function importPermission(group, claimed) {
  const leaders = group.members.filter((m) => m.role === 'mod')
  const leaderNames = leaders.slice(0, 8).map((m) => m.rsn)
  if (!claimed.length) return { allowed: false, reason: 'claim', as: null, memberOf: [], leaders: leaderNames }
  const keys = new Set(claimed.flatMap((c) => [nameKey(c.username), nameKey(c.displayName)]).filter(Boolean))
  const as = leaders.find((m) => keys.has(nameKey(m.rsn)))
  if (as) return { allowed: true, reason: null, as: as.rsn, memberOf: [], leaders: leaderNames }
  const memberOf = group.members.filter((m) => keys.has(nameKey(m.rsn))).map((m) => m.rsn)
  return { allowed: false, reason: 'role', as: null, memberOf, leaders: leaderNames }
}

/**
 * { name, description, clanChat, homeworld, links, foundedAt, members: [{ rsn, role, rankTitle, joinedAt, ehp, ehb, accountType, build }], skipped: [{ name, reason }], total } from a group as Wise Old Man returns it.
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
    const p = m?.player || {}
    members.push({
      rsn,
      role: mapRole(m?.role),
      rankTitle: rankTitle(m?.role),
      joinedAt: cleanDate(m?.createdAt),
      ehp: hours(p.ehp),
      ehb: hours(p.ehb),
      accountType: ACCOUNT_TYPES.has(p.type) ? p.type : '',
      build: BUILDS.has(p.build) ? p.build : '',
    })
  }
  members.sort((a, b) => Number(b.role === 'mod') - Number(a.role === 'mod'))
  if (members.length > MAX_MEMBERS) {
    for (const m of members.splice(MAX_MEMBERS)) skipped.push({ name: m.rsn, reason: `Over the ${MAX_MEMBERS} member limit` })
  }
  // Wise Old Man's clan chat and homeworld come along when they are valid here; a bad one is simply left out.
  return { name, description, clanChat: cleanClanChat(group?.clanChat) || '', homeworld: cleanWorld(group?.homeworld) || 0, links: cleanLinks(group?.socialLinks), foundedAt: cleanDate(group?.createdAt), members, skipped, total: memberships.length }
}
