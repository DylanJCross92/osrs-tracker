// Pure rules for the site's own share statistics: which analytics events are shares, and which page loads are people
// arriving through a shared link. Kept free of imports so they are easy to test; the sending happens in analytics.js
// (shares) and the router (visits).

// How each share button describes itself, in the three groups the admin page reports.
const METHOD_GROUP = {
  copy_link: 'link',
  copy_message: 'link',
  live: 'link',
  snapshot: 'link',
  download: 'image',
  download_image: 'image',
  copy_image: 'image',
  x: 'social',
  reddit: 'social',
  native: 'social',
}

// The analytics event for each thing that can be shared, and what it is called in the statistics.
const SHARE_EVENTS = {
  share_card: 'weekly_card',
  challenge_share: 'challenge',
  record_share: 'record',
  goal_share: 'goal',
  plan_share: 'plan',
  clan_share: 'clan',
  wrapped_share: 'wrapped',
  clan_wrapped_share: 'clan_wrapped',
  campfire_share: 'campfire',
  level_99_share: 'level99',
  milestone_share: 'milestone',
  top_gainer_share: 'top_gainer',
  competition_share: 'competition',
  pace_share: 'pace',
  route_share: 'route',
  twin_share: 'twin',
  invite_share: 'invite',
}
// Events that are always a copied link.
const LINK_EVENTS = { calc_share: 'calculator', compare_share_copy: 'compare', shared_plan_link_copied: 'plan' }

/**
 * { kind, method, item } when an analytics event is somebody sharing a link or image, otherwise null. `item` is what was shared
 * (a player's name, a clan or plan name, a skill), when the share button said; it goes to the site's own share count only.
 */
export function shareFromEvent(event, params = {}) {
  const item = typeof params?.item === 'string' && params.item.trim() ? { item: params.item.trim().slice(0, 80) } : {}
  if (LINK_EVENTS[event]) return { kind: LINK_EVENTS[event], method: 'link', ...item }
  const kind = SHARE_EVENTS[event]
  const method = METHOD_GROUP[params?.method]
  return kind && method ? { kind, method, ...item } : null
}

/**
 * Which player (or player and record) a shared link is about, in the same words the share buttons use, so a share and the
 * visits it brings add up on one line. '' for links that name nothing public (a clan invite, a plan).
 */
export function sharedLinkItem(path) {
  const p = String(path || '')
  const decode = (v) => {
    try {
      return decodeURIComponent(v).toLowerCase()
    } catch {
      return String(v).toLowerCase()
    }
  }
  let m = /^\/(?:challenge|twin|invite)\/([^/?#]+)/i.exec(p)
  if (m) return decode(m[1])
  m = /^\/player\/([^/?#]+)\/records\/([^/?#]+)/i.exec(p)
  if (m) return `${decode(m[1])} · ${decode(m[2])}`
  // A clan's Wrapped is named by the clan's address (the same words its share buttons send).
  m = /^\/clans\/([^/?#]+)\/wrapped(?:\/|$|\?)/i.exec(p)
  if (m) return decode(m[1])
  // A shared fire names the player whose part it shows, then the skill.
  m = /^\/campfires\/([^/?#]+)\?(?:[^#]*&)?player=([^&#]+)/i.exec(p)
  if (m) return `${decode(m[2].replace(/\+/g, ' '))} · ${decode(m[1])}`
  m = /^\/player\/([^/?#]+)\/(?:goals|card\/weekly|wrapped|level-99|milestone|top-gainer)(?:\/|$|\?)/i.exec(p) || /^\/wrapped\/vs\/([^/?#]+)/i.exec(p)
  return m ? decode(m[1]) : ''
}

/**
 * What a page load was, if it came through a shared link: a challenge, a record, a goal, a weekly card, a Wrapped, a plan, a 99 or
 * other milestone, a top gainer count, or (for links that carry ?from=share) a planner, compare, calculator or competition link. `path` is where the person first asked to go,
 * before the app redirected them. Returns null for everything else.
 */
export function sharedLinkKind(path, query = {}) {
  const p = String(path || '')
  if (/^\/challenge\/[^/]+/i.test(p)) return 'challenge'
  if (/^\/twin\/[^/]+/i.test(p)) return 'twin'
  if (/^\/invite\/[^/]+/i.test(p)) return 'invite'
  if (/^\/player\/[^/]+\/records\/[^/]+/i.test(p)) return 'record'
  if (/^\/player\/[^/]+\/goals\/[^/]+/i.test(p)) return 'goal'
  if (/^\/player\/[^/]+\/card\/weekly/i.test(p)) return 'weekly_card'
  if (/^\/player\/[^/]+\/wrapped(?:\/|$)/i.test(p) || /^\/wrapped\/vs\/[^/]+/i.test(p)) return 'wrapped'
  if (/^\/player\/[^/]+\/level-99\/[^/]+/i.test(p)) return 'level99'
  if (/^\/player\/[^/]+\/milestone\/[^/]+/i.test(p)) return 'milestone'
  if (/^\/player\/[^/]+\/top-gainer(?:\/|$)/i.test(p)) return 'top_gainer'
  if (/^\/clans\/[^/]+\/wrapped(?:\/|$|\?)/i.test(p)) return 'clan_wrapped'
  if (/^\/plan\/[^/]+/i.test(p)) return 'plan'
  if (/^\/join\/[^/]+/i.test(p)) return 'clan'
  if (query?.from === 'share') {
    // A pace chart and a route are shared as planner or calculator links; `of` says which button made the link.
    if (query.of === 'pace' && /^\/planner/i.test(p)) return 'pace'
    if (query.of === 'route' && /^\/(planner|calculators)/i.test(p)) return 'route'
    if (/^\/competitions\/\d+/i.test(p)) return 'competition'
    if (/^\/campfires(\/|\?|$)/i.test(p)) return 'campfire'
    if (/^\/planner/i.test(p)) return 'plan'
    if (/^\/compare/i.test(p)) return 'compare'
    if (/^\/calculators/i.test(p)) return 'calculator'
  }
  return null
}

// Where a visitor came from. Must match SOURCES on the server (server/src/utils/shareStats.js), which counts anything else as direct.
const TAG_ALIASES = { twitter: 'x', fb: 'facebook', ig: 'instagram', yt: 'youtube', ddg: 'duckduckgo', runescape_wiki: 'wiki', openai: 'chatgpt' }
const TAGGED = ['discord', 'x', 'reddit', 'facebook', 'instagram', 'tiktok', 'youtube', 'twitch', 'google', 'bing', 'duckduckgo', 'wiki', 'chatgpt', 'perplexity', 'claude', 'gemini', 'copilot']

// The source a site's name stands for ('l.facebook.com', 'chatgpt.com'), or '' for one with no line of its own.
function hostSource(host) {
  const is = (...domains) => domains.some((d) => host === d || host.endsWith(`.${d}`))
  // The AI tools come first: Gemini lives on a google.com address.
  if (is('chatgpt.com', 'chat.openai.com')) return 'chatgpt'
  if (is('perplexity.ai')) return 'perplexity'
  if (is('claude.ai')) return 'claude'
  if (is('gemini.google.com')) return 'gemini'
  if (is('copilot.microsoft.com', 'copilot.com')) return 'copilot'
  if (is('discord.com', 'discordapp.com', 'discord.gg')) return 'discord'
  if (is('twitter.com', 'x.com', 't.co')) return 'x'
  if (is('reddit.com', 'redd.it')) return 'reddit'
  if (is('facebook.com', 'fb.com', 'fb.me', 'messenger.com')) return 'facebook'
  if (is('instagram.com')) return 'instagram'
  if (is('tiktok.com')) return 'tiktok'
  if (is('youtube.com', 'youtu.be')) return 'youtube'
  if (is('twitch.tv')) return 'twitch'
  if (host.split('.').includes('google')) return 'google'
  if (is('bing.com')) return 'bing'
  if (is('duckduckgo.com')) return 'duckduckgo'
  if (is('oldschool.runescape.wiki')) return 'wiki'
  return ''
}

/** A link's utm_source as it is counted ('chatgpt.com', 'spring-newsletter'), or '' when it has none worth keeping. */
export function utmTag(search) {
  let raw = ''
  try {
    raw = String(new URLSearchParams(search).get('utm_source') || '')
  } catch {
    return ''
  }
  // The same rule as cleanTag on the server.
  return raw.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '').replace(/^[._-]+/, '').slice(0, 40)
}

/** The referring site's name without "www." ('l.facebook.com'), or '' when there is none, it is junk or it is this site. */
export function referrerHost(referrer, ownHost = '') {
  if (!referrer) return ''
  let host
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
  const own = String(ownHost).toLowerCase().replace(/^www\./, '')
  return own && (host === own || host.endsWith(`.${own}`)) ? '' : host
}

/**
 * Where a visitor came from. In order:
 *  1. a tag on the link itself, ?utm_source=facebook (so a link you post somewhere says where it was posted);
 *  2. the site that sent them, from document.referrer;
 *  3. with no referrer at all (apps often send none): Facebook's click id (?fbclid) or the in-app browser of Facebook, Instagram or TikTok;
 *  4. otherwise direct.
 * Visits from this site itself count as direct. `search` is location.search, `userAgent` navigator.userAgent.
 */
export function referrerSource(referrer, ownHost = '', { search = '', userAgent = '' } = {}) {
  const tag = utmTag(search)
  const id = TAG_ALIASES[tag] || (TAGGED.includes(tag) ? tag : hostSource(tag.replace(/^www\./, '')))
  if (TAGGED.includes(id)) return id
  if (!referrer) {
    const app = appSource(search, userAgent)
    // A tag we have no line for still says the link was posted somewhere else.
    return app === 'direct' && tag ? 'other' : app
  }
  const host = referrerHost(referrer, ownHost)
  return host ? hostSource(host) || 'other' : 'direct'
}

// Links opened inside an app often arrive with no referrer; the app still leaves its mark.
function appSource(search, userAgent) {
  try {
    if (new URLSearchParams(search).has('fbclid')) return 'facebook'
  } catch {
    /* ignore */
  }
  const ua = String(userAgent || '')
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'facebook'
  if (/Instagram/i.test(ua)) return 'instagram'
  if (/musical_ly|TikTok|BytedanceWebview/i.test(ua)) return 'tiktok'
  return 'direct'
}

/**
 * Whether this browser still owes the server a visit of this kind today, remembering it when it does. A person who
 * opens the same shared link five times in a day, or refreshes, is one visit. `store` is only for tests.
 */
export function claimVisit(key, now = new Date(), store) {
  const KEY = 'tickgains-visits-v1'
  const today = now.toISOString().slice(0, 10)
  try {
    const s = store || window.localStorage
    const seen = JSON.parse(s.getItem(KEY) || '{}')
    if (seen[key] === today) return false
    const next = { [key]: today }
    // Keep only today's entries so the record stays tiny.
    for (const [k, v] of Object.entries(seen)) if (v === today) next[k] = v
    s.setItem(KEY, JSON.stringify(next))
    return true
  } catch {
    // Without storage we cannot tell, so count it once per page load rather than never.
    return true
  }
}
