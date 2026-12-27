// What a clan page says about a member that came with an import from Wise Old Man: the account type and build, and the efficiency hours as they were
// on the day of the import. Pure, so it is easy to test.

const TYPES = { ironman: 'Ironman', hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', fresh_start: 'Fresh start' }
const BUILDS = { f2p: 'F2P', f2p_lvl3: 'F2P level 3', lvl3: 'Level 3', zerker: 'Zerker', def1: '1 Defence', hp10: '10 Hitpoints' }
const hours = (n) => Math.round(n).toLocaleString('en-US')

/** The account type and build in a few words ("Ironman, F2P"), or '' for an ordinary main. */
export function accountText(member) {
  return [TYPES[member?.accountType], BUILDS[member?.build]].filter(Boolean).join(', ')
}

/** The small facts under a member's name from an import: account, then EHP and EHB. [] when there are none. */
export function importedFacts(member) {
  const out = []
  const account = accountText(member)
  if (account) out.push(account)
  if (member?.ehp) out.push(`${hours(member.ehp)} EHP`)
  if (member?.ehb) out.push(`${hours(member.ehb)} EHB`)
  return out
}

export const LINK_LABELS = { website: 'Website', discord: 'Discord', twitter: 'Twitter', youtube: 'YouTube', twitch: 'Twitch' }

/** The clan's links as [{ kind, label, href }] in a steady order. */
export function clanLinks(links) {
  return Object.keys(LINK_LABELS)
    .filter((kind) => typeof links?.[kind] === 'string' && links[kind].startsWith('https://'))
    .map((kind) => ({ kind, label: LINK_LABELS[kind], href: links[kind] }))
}
