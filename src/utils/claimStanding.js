// How the signed-in account stands with one name, in a word that can be compared: what its list of claims says against what a profile page is
// showing. When the two differ the page reads the claim again, so a temporary grant (or an approval) appears on a page that was already open.
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()

/** From the account's own lists (see useAuth): 'pending', 'temporary <until>', 'owner' or ''. */
export function standingInList(name, { profiles = [], pending = [], provisional = [] }) {
  if (!name) return ''
  const temporary = provisional.find((c) => same(c.player?.username, name))
  if (temporary) return `temporary ${temporary.provisionalUntil}`
  if (profiles.some((p) => same(p.username, name))) return 'owner'
  return pending.some((c) => same(c.player?.username, name)) ? 'pending' : ''
}

/** The same words for what a page was told about the profile (GET /players/:name/claim). */
export function standingShown(claim) {
  if (claim?.mine === 'owner') return claim.provisionalUntil ? `temporary ${claim.provisionalUntil}` : 'owner'
  return claim?.mine === 'pending' ? 'pending' : ''
}
