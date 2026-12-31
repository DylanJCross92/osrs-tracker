// What counts as a share and as a visit through a shared link. Only these words are ever stored, so a request cannot
// fill the table with anything else.
import { bucketLabels } from './statsRange.js'

// What was shared. Visits use the same kinds, plus 'site' for any first visit of the day.
export const KIND_LABELS = {
  weekly_card: 'Weekly card',
  challenge: 'Challenge',
  record: 'Record',
  goal: 'Goal',
  plan: 'Plan',
  calculator: 'Calculator',
  compare: 'Compare',
  clan: 'Clan invite',
  wrapped: 'Wrapped',
  clan_wrapped: 'Clan Wrapped',
  campfire: 'Campfire',
  level99: 'Level 99',
  milestone: 'Milestone',
  top_gainer: 'Top gainer',
  competition: 'Competition',
  pace: 'Pace chart',
  route: 'Route',
  twin: 'Account twin',
  invite: 'Friend invite',
}
export const KINDS = Object.keys(KIND_LABELS)

// How it was shared: a link copied, an image saved or copied, or a post (X, Reddit or the phone's share sheet).
export const SHARE_METHODS = ['link', 'image', 'social']

// Where a visitor came from, as far as the browser tells us.
export const SOURCE_LABELS = {
  discord: 'Discord',
  x: 'X / Twitter',
  reddit: 'Reddit',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  twitch: 'Twitch',
  google: 'Google',
  bing: 'Bing',
  duckduckgo: 'DuckDuckGo',
  wiki: 'OSRS Wiki',
  chatgpt: 'ChatGPT',
  perplexity: 'Perplexity',
  claude: 'Claude',
  gemini: 'Gemini',
  copilot: 'Copilot',
  other: 'Other sites',
  direct: 'Direct or app',
}
export const SOURCES = Object.keys(SOURCE_LABELS)

/**
 * What was shared, as a short label ("zezima", "The Skilling Clan", "my 99 plan"): a player's name, a clan or plan name, a skill.
 * Control characters go, runs of spaces collapse, and it is cut to 80 characters. '' when there is nothing usable.
 */
export function cleanItem(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

/** { kind, method, item } from a request body (item only when there is one), or null when it is not a known share. */
export function cleanShare(body) {
  const kind = body?.kind
  const method = body?.method
  if (!KINDS.includes(kind) || !SHARE_METHODS.includes(method)) return null
  const item = cleanItem(body?.item)
  return item ? { kind, method, item } : { kind, method }
}

// A referring site's name ('l.facebook.com'): lower case letters, digits, dots and dashes only, so nothing else is ever stored.
const HOST = /^[a-z0-9]([a-z0-9.-]{0,78}[a-z0-9])?$/
export const cleanHost = (value) => (typeof value === 'string' && HOST.test(value.trim().toLowerCase()) ? value.trim().toLowerCase() : '')

/** A link's utm_source as it is stored: lower case letters, digits, dots, dashes and underscores, at most 40. */
export const cleanTag = (value) => (typeof value === 'string' ? value.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '').replace(/^[._-]+/, '').slice(0, 40) : '')

/**
 * { kind, source, item } from a request body, or null. A missing or unknown source counts as direct. A site visit's item is the referring site's
 * name. Kind 'utm' counts a tagged link: its item is the utm_source, whatever it says.
 */
export function cleanVisit(body) {
  const kind = body?.kind
  if (kind !== 'site' && kind !== 'utm' && !KINDS.includes(kind)) return null
  const source = SOURCES.includes(body?.source) ? body.source : 'direct'
  const out = { kind, source }
  if (kind === 'utm') {
    const tag = cleanTag(body?.item)
    return tag ? { ...out, item: tag } : null
  }
  const item = kind === 'site' ? (source === 'direct' ? '' : cleanHost(body?.item)) : cleanItem(body?.item)
  return item ? { ...out, item } : out
}

// The kinds whose link names a player (the item starts with the player's name, a record also with its type after " · ").
export const PLAYER_KINDS = ['weekly_card', 'record', 'goal', 'challenge', 'wrapped', 'campfire', 'level99', 'milestone', 'top_gainer', 'invite']
/** The player a line names, or '' when it is not a kind that names one. */
export const playerOf = (kind, item) => (PLAYER_KINDS.includes(kind) ? String(item).split(' · ')[0].trim() : '')

// Where a share went or a visitor came from, counted up from the detail rows ({ type, kind, item, detail, n }) for one line.
function tallyDetail(detailRows, match) {
  const methods = { link: 0, image: 0, social: 0 }
  const from = new Map()
  for (const r of detailRows || []) {
    if (!match(r)) continue
    const n = Number(r.n) || 0
    if (r.type === 'share') {
      if (r.detail in methods) methods[r.detail] += n
    } else from.set(r.detail, (from.get(r.detail) || 0) + n)
  }
  const sources = SOURCES.map((s) => ({ source: s, label: SOURCE_LABELS[s], visits: from.get(s) || 0 })).filter((s) => s.visits > 0).sort((a, b) => b.visits - a.visits)
  return { methods, sources }
}

/**
 * The most shared items from the stored rows ({ type, kind, item, n }): one line per kind and item with its shares and the
 * visits it brought, busiest first, and (from `detailRows`, { type, kind, item, detail, n }) how it was shared and where its
 * visitors came from. [{ kind, label, item, player, shares, visits, methods, sources }].
 */
export function summarizeItems(rows, limit = 40, detailRows = []) {
  const out = new Map()
  for (const r of rows) {
    const label = KIND_LABELS[r.kind]
    if (!label || !r.item) continue
    const key = `${r.kind}\u0000${r.item}`
    const line = out.get(key) || { kind: r.kind, label, item: r.item, player: playerOf(r.kind, r.item), shares: 0, visits: 0 }
    line[r.type === 'share' ? 'shares' : 'visits'] += Number(r.n) || 0
    out.set(key, line)
  }
  return [...out.values()]
    .sort((a, b) => b.visits - a.visits || b.shares - a.shares || a.item.localeCompare(b.item))
    .slice(0, limit)
    .map((line) => ({ ...line, ...tallyDetail(detailRows, (r) => r.kind === line.kind && r.item === line.item) }))
}

/**
 * The same, rolled up by player: everything that names a player (their weekly cards, records, goals, challenges, milestones and Wrapped) added together,
 * so it is clear whose links are shared and opened most. [{ player, shares, visits, kinds: [{ kind, label, shares, visits }], methods, sources }].
 */
export function summarizePlayers(rows, detailRows = [], limit = 30) {
  const out = new Map()
  for (const r of rows) {
    const player = playerOf(r.kind, r.item)
    if (!player || !KIND_LABELS[r.kind]) continue
    const key = player.toLowerCase()
    const line = out.get(key) || { player, shares: 0, visits: 0, kinds: new Map() }
    const k = line.kinds.get(r.kind) || { kind: r.kind, label: KIND_LABELS[r.kind], shares: 0, visits: 0 }
    const n = Number(r.n) || 0
    const field = r.type === 'share' ? 'shares' : 'visits'
    line[field] += n
    k[field] += n
    line.kinds.set(r.kind, k)
    out.set(key, line)
  }
  return [...out.values()]
    .sort((a, b) => b.visits - a.visits || b.shares - a.shares || a.player.localeCompare(b.player))
    .slice(0, limit)
    .map((line) => ({
      player: line.player,
      shares: line.shares,
      visits: line.visits,
      kinds: [...line.kinds.values()].sort((a, b) => b.visits + b.shares - (a.visits + a.shares)),
      ...tallyDetail(detailRows, (r) => playerOf(r.kind, r.item).toLowerCase() === line.player.toLowerCase()),
    }))
}

/**
 * The players of today, yesterday and the last 7 days, each ranked as summarizePlayers does, from rows of the last 7 days that carry `ago`
 * (0 is today, 1 yesterday). { today, yesterday, week }.
 */
export function playersByPeriod(rows = [], detailRows = [], limit = 15) {
  const within = (max, min = 0) => (r) => Number(r.ago) >= min && Number(r.ago) <= max
  const pick = (max, min) => summarizePlayers(rows.filter(within(max, min)), detailRows.filter(within(max, min)), limit)
  return { today: pick(0, 0), yesterday: pick(1, 1), week: pick(6, 0) }
}

/**
 * Which shared links brought new accounts. rows: one per account made in the window, { kind, item, source, claimStarted, claimed }, where
 * kind, item and source are the first shared link that account's browser opened before signing up, and the site that sent it (null when it
 * came some other way). shareRows ({ kind, item, detail, n }, how each link was shared: link, image or social) say how the links that
 * brought people were shared; the stored items are compared in lower case, as a landing page's address is. Links that name a player
 * are grouped by that player, the rest (a clan invite, a plan, a calculator) by what kind of link they were.
 * { accounts, fromShares, started, claimed, lines: [{ key, name, player, kind, label, signups, started, claimed, sources: [{ source, label, signups }],
 * shared: [{ kind, label, detail, signups, claimed, methods: { link, image, social } }] }] }, most sign-ups first.
 */
export function summarizeSignups(rows = [], shareRows = []) {
  const lines = new Map()
  const out = { accounts: rows.length, fromShares: 0, started: 0, claimed: 0, lines: [] }
  const methodsOf = (kind, item) => {
    const m = { link: 0, image: 0, social: 0 }
    const want = String(item || '').toLowerCase()
    for (const r of shareRows) if (r.kind === kind && String(r.item || '').toLowerCase() === want && r.detail in m) m[r.detail] += Number(r.n) || 0
    return m
  }
  for (const r of rows) {
    const label = KIND_LABELS[r.kind]
    if (!label) continue
    const player = playerOf(r.kind, r.item || '')
    const key = player ? `p:${player.toLowerCase()}` : `k:${r.kind}`
    const line = lines.get(key) || { key, name: player || label, player, kind: player ? '' : r.kind, label: player ? 'Player' : label, signups: 0, started: 0, claimed: 0, sources: new Map(), shared: new Map() }
    const started = !!(r.claimStarted || r.claimed)
    line.signups++
    out.fromShares++
    if (started) {
      line.started++
      out.started++
    }
    if (r.claimed) {
      line.claimed++
      out.claimed++
    }
    if (SOURCE_LABELS[r.source]) line.sources.set(r.source, (line.sources.get(r.source) || 0) + 1)
    // What exactly was opened: the kind of link and, past the player's name, which record or skill (or, for a clan or plan, its name).
    const detail = player ? String(r.item || '').split(' · ').slice(1).join(' · ').trim() : String(r.item || '').trim()
    const id = `${r.kind}\u0000${detail}`
    const what = line.shared.get(id) || { kind: r.kind, label, detail, signups: 0, claimed: 0, methods: methodsOf(r.kind, r.item) }
    what.signups++
    if (r.claimed) what.claimed++
    line.shared.set(id, what)
    lines.set(key, line)
  }
  out.lines = [...lines.values()]
    .sort((a, b) => b.claimed - a.claimed || b.signups - a.signups || a.name.localeCompare(b.name))
    .map((l) => ({
      ...l,
      sources: [...l.sources].map(([source, signups]) => ({ source, label: SOURCE_LABELS[source], signups })).sort((a, b) => b.signups - a.signups),
      shared: [...l.shared.values()].sort((a, b) => b.signups - a.signups || b.claimed - a.claimed || a.label.localeCompare(b.label)),
    }))
  return out
}

/**
 * How well each person's friend invite link works. itemRows ({ type, kind, item, n }) are the site's own share and visit tallies; the invite ones
 * (kind 'invite') are named by the player the link belongs to. inviters: one row per account whose invite link brought a new account in the range,
 * { signups, claimed, names: [{ u: username, d: display name }] } where `names` are the profiles that account owns. Sign-ups and claims are exact (they
 * come from the invite records); shares and opens are counted as the site counts them, one open per browser per day. An account that owns several
 * profiles is shown under the one whose link was shared or opened, else its first.
 * { totals: { people, shares, visits, signups, claimed }, people: [{ player, shares, visits, signups, claimed }] }, those whose link brought the most
 * claimed profiles first.
 */
export function summarizeInvites(itemRows = [], inviters = [], limit = 30) {
  const lines = new Map()
  const lineFor = (key, name) => {
    const line = lines.get(key) || { key, player: name, shares: 0, visits: 0, signups: 0, claimed: 0 }
    lines.set(key, line)
    return line
  }
  for (const r of itemRows) {
    if (r.kind !== 'invite' || !r.item) continue
    const line = lineFor(String(r.item).toLowerCase(), String(r.item))
    line[r.type === 'share' ? 'shares' : 'visits'] += Number(r.n) || 0
  }
  for (const who of inviters) {
    const names = (who.names || []).filter((n) => n?.u)
    const named = names.find((n) => lines.has(String(n.u).toLowerCase())) || names[0]
    if (!named) continue
    const line = lineFor(String(named.u).toLowerCase(), named.d || named.u)
    line.player = named.d || line.player
    line.signups += Number(who.signups) || 0
    line.claimed += Number(who.claimed) || 0
  }
  const people = [...lines.values()].sort((a, b) => b.claimed - a.claimed || b.signups - a.signups || b.visits - a.visits || b.shares - a.shares || a.player.localeCompare(b.player))
  const sum = (key) => people.reduce((n, p) => n + p[key], 0)
  return {
    totals: { people: people.length, shares: sum('shares'), visits: sum('visits'), signups: sum('signups'), claimed: sum('claimed') },
    people: people.slice(0, limit).map(({ key, ...p }) => p),
  }
}

/**
 * Turns the stored rows ({ day, type, kind, detail, n }) into what the admin page shows: totals, a line per kind, where
 * visitors came from and one point per day. `days` is the window, ending at `today` (YYYY-MM-DD).
 */
export function summarize(rows, days, today) {
  const totals = { shares: 0, link: 0, image: 0, social: 0, visits: 0, siteVisits: 0 }
  const byKind = new Map(KINDS.map((k) => [k, { kind: k, label: KIND_LABELS[k], shares: 0, link: 0, image: 0, social: 0, visits: 0 }]))
  const sources = new Map()
  const daily = new Map()
  for (const day of bucketLabels(days, today)) daily.set(day, { day, shares: 0, visits: 0, site: 0 })

  for (const r of rows) {
    const n = Number(r.n) || 0
    const day = daily.get(r.day)
    if (r.type === 'share') {
      const k = byKind.get(r.kind)
      if (!k) continue
      k.shares += n
      if (r.detail in k) k[r.detail] += n
      totals.shares += n
      if (r.detail in totals) totals[r.detail] += n
      if (day) day.shares += n
    } else if (r.kind === 'site') {
      totals.siteVisits += n
      if (day) day.site += n
    } else {
      const k = byKind.get(r.kind)
      if (!k) continue
      k.visits += n
      totals.visits += n
      sources.set(r.detail, (sources.get(r.detail) || 0) + n)
      if (day) day.visits += n
    }
  }
  return {
    days,
    totals,
    byKind: [...byKind.values()].sort((a, b) => b.shares + b.visits - (a.shares + a.visits)),
    sources: SOURCES.map((s) => ({ source: s, label: SOURCE_LABELS[s], visits: sources.get(s) || 0 })).filter((s) => s.visits > 0).sort((a, b) => b.visits - a.visits),
    daily: [...daily.values()],
  }
}

/**
 * Where people who opened the site came from, from the stored rows: `rows` are one per day and source ({ day, detail, n }, type 'visit',
 * kind 'site'), `itemRows` the referring sites ({ item, n }) and `previous` the visits in the period before (a number).
 * A visit is one browser's first visit of the day. Returns the total, how many were direct and how many came from other sites,
 * each source with its share, the sites that sent the most people, the utm_source tags people arrived with (`tagRows`, { item, n }) and one point
 * per day.
 */
export function summarizeTraffic(rows, itemRows, days, today, previous = 0, tagRows = []) {
  const bySource = new Map()
  const daily = new Map()
  for (const day of bucketLabels(days, today)) daily.set(day, { day, total: 0, referred: 0 })
  let total = 0
  for (const r of rows) {
    const n = Number(r.n) || 0
    const source = SOURCES.includes(r.detail) ? r.detail : 'direct'
    bySource.set(source, (bySource.get(source) || 0) + n)
    total += n
    const day = daily.get(r.day)
    if (day) {
      day.total += n
      if (source !== 'direct') day.referred += n
    }
  }
  const direct = bySource.get('direct') || 0
  const pct = (n) => (total ? Math.round((n / total) * 1000) / 10 : 0)
  const sites = new Map()
  for (const r of itemRows) {
    const host = cleanHost(r.item)
    if (host) sites.set(host, (sites.get(host) || 0) + (Number(r.n) || 0))
  }
  const tags = new Map()
  for (const r of tagRows) {
    const tag = cleanTag(r.item)
    if (tag) tags.set(tag, (tags.get(tag) || 0) + (Number(r.n) || 0))
  }
  return {
    days,
    total,
    previous: Number(previous) || 0,
    direct,
    referred: total - direct,
    sources: SOURCES.map((s) => ({ source: s, label: SOURCE_LABELS[s], visits: bySource.get(s) || 0, pct: pct(bySource.get(s) || 0) }))
      .filter((s) => s.visits > 0)
      .sort((a, b) => b.visits - a.visits || a.label.localeCompare(b.label)),
    sites: [...sites.entries()].map(([site, visits]) => ({ site, visits })).sort((a, b) => b.visits - a.visits || a.site.localeCompare(b.site)).slice(0, 12),
    tags: [...tags.entries()].map(([tag, visits]) => ({ tag, visits })).sort((a, b) => b.visits - a.visits || a.tag.localeCompare(b.tag)).slice(0, 20),
    daily: [...daily.values()],
  }
}
