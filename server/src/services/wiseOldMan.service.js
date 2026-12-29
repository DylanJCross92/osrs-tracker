import { SKILL_NAMES } from './osrsHiscores.service.js'
import { WOM_LIMITS, createWomBudget } from '../utils/womBudget.js'

// Thin client for Wise Old Man's public API, used only to backfill history
// for a brand-new player, our own hourly sync is the source of truth
// going forward. No API key: https://docs.wiseoldman.net/api, 20 req/min,
// so deep history (years of densely-tracked snapshots) takes real wall time
// to pull; callers should surface progress rather than assume this is fast.
const WOM_BASE_URL = 'https://api.wiseoldman.net/v2'

// WOM keys its skills in lowercase, matching our names, except Runecraft.
const WOM_SKILL_KEY_OVERRIDES = { Runecraft: 'runecrafting' }
function womSkillKey(name) {
  return WOM_SKILL_KEY_OVERRIDES[name] ?? name.toLowerCase()
}

const PAGE_SIZE = 200
const MAX_PAGES = 75 // up to 15,000 snapshots, enough for years of dense history
// Pause between pages of one player's history: keeps us under WOM's 20-req/min limit without a key, and much shorter with one (100 a minute).
const requestDelayMs = () => (process.env.WOM_API_KEY || '').trim() ? 700 : 3200
const RATE_LIMIT_BACKOFF_MS = 65_000 // a minute-window reset, plus a little slack

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Every call to Wise Old Man, from the history imports and from clan imports alike, shares one allowance (see utils/womBudget.js). With WOM_API_KEY
// set (a key is free from their Discord) the limits are the much higher keyed ones. They ask for a User-Agent so they can reach out; without one they
// may block the address.
const apiKey = () => (process.env.WOM_API_KEY || '').trim()
const budget = createWomBudget(apiKey() ? WOM_LIMITS.keyed : WOM_LIMITS.keyless)
const womHeaders = () => ({ 'User-Agent': 'TickGains (https://tickgains.com)', Accept: 'application/json', ...(apiKey() ? { 'x-api-key': apiKey() } : {}) })

/**
 * How many players' histories are fetched at once. One at a time without a key (its 20 calls a minute are all one fetch can use). A fetch spends most
 * of its time waiting for Wise Old Man to answer (2 to 3 seconds a page), so with a key three together use about 70 of its 100 calls a minute.
 */
export const womHistoryConcurrency = () => ((process.env.WOM_API_KEY || '').trim() ? 3 : 1)

/** How much of Wise Old Man's allowance has been used lately, for the admin imports page: { keyed, minute, hour, day, limits }. */
export function womAllowance() {
  return { keyed: Boolean(apiKey()), ...budget.usage() }
}

/**
 * One GET to Wise Old Man within the shared allowance. Waits for room (a background import may wait a long time; a call someone is waiting
 * for passes `priority` and `maxWaitMs`, and gives up with null instead of making them wait). Returns the Response, or null when it
 * could not be made at all.
 */
async function womGet(path, { priority = false, maxWaitMs = Infinity } = {}) {
  const wait = budget.waitMs(Date.now(), { priority })
  if (wait > maxWaitMs) return null
  if (wait > 0) await sleep(wait)
  budget.record()
  try {
    return await fetch(`${WOM_BASE_URL}${path}`, { headers: womHeaders() })
  } catch {
    return null
  }
}

/**
 * A Wise Old Man group with its members, for importing a clan: { group } with the JSON, or { error } (not-found, busy or unavailable).
 * Public; a person is waiting, so it never queues behind the background imports for more than a few seconds.
 */
export async function fetchWomGroup(id) {
  const res = await womGet(`/groups/${encodeURIComponent(id)}`, { priority: true, maxWaitMs: 8_000 })
  if (!res) return { error: 'busy' }
  if (res.status === 404) return { error: 'not-found' }
  if (res.status === 429) return { error: 'busy' }
  if (!res.ok) return { error: 'unavailable' }
  try {
    return { group: await res.json() }
  } catch {
    return { error: 'unavailable' }
  }
}

function normalizeWomEntry(entry) {
  return {
    level: entry?.level > 0 ? entry.level : 1,
    xp: Math.max(entry?.experience ?? 0, 0),
    rank: entry?.rank > 0 ? entry.rank : null,
  }
}

function mapSnapshot(snap) {
  const capturedAt = new Date(snap.createdAt)
  const skillsData = snap.data?.skills ?? {}
  const skills = {}
  for (const name of SKILL_NAMES) skills[name] = normalizeWomEntry(skillsData[womSkillKey(name)])
  return { capturedAt, overall: normalizeWomEntry(skillsData.overall), skills }
}

/**
 * Fetches one page of snapshots, retrying once after a backoff on a 429.
 * Returns null (never throws) on anything else going wrong, so the caller
 * can just stop paginating and use whatever it already has.
 */
async function fetchPage(username, offset) {
  const path = `/players/${encodeURIComponent(username)}/snapshots?limit=${PAGE_SIZE}&offset=${offset}`
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await womGet(path)
    if (!res) return null
    if (res.status === 429) {
      if (attempt === 0) {
        await sleep(RATE_LIMIT_BACKOFF_MS)
        continue
      }
      return null
    }
    if (!res.ok) return null // 404 (not tracked on WOM), etc.
    try {
      return await res.json()
    } catch {
      return null
    }
  }
  return null
}

/**
 * Walks a player's historical snapshots on Wise Old Man one page at a time (newest first, as WOM serves them), handing each page, already
 * mapped to our own snapshot shape ({ capturedAt, overall, skills }), to `onPage` and then letting it go. Only one page is ever held, however
 * deep the history is: a densely tracked account has 15,000+ snapshots, and WOM's raw snapshots (every skill, boss and activity) filled the
 * server's memory when they were all kept at once. Returns how many snapshots WOM gave.
 * WOM only has data going back to whenever the community started tracking that player, which varies hugely, this is a best-effort backfill,
 * not a guarantee of full account history. Never throws for WOM itself (an unknown player, an unreachable WOM or an unexpected answer just
 * ends the walk); an error from `onPage` is the caller's and passes through.
 *
 * This runs in the background (see players.service.js) and can take well over a minute for a densely-tracked account, since WOM's rate limit
 * caps us at ~20 req/min, hence the console logging, our only visibility into a long-running import once it's detached from the request that
 * started it.
 */
export async function streamWomHistory(username, onPage, { startOffset = 0, shouldStop = () => false } = {}) {
  let seen = 0
  // `startOffset` carries on a walk that was cut off; `shouldStop` is asked before each page, so a server being shut down stops between pages.
  for (let page = Math.floor(startOffset / PAGE_SIZE); page < MAX_PAGES; page++) {
    if (shouldStop()) break
    const batch = await fetchPage(username, page * PAGE_SIZE)
    if (!Array.isArray(batch) || batch.length === 0) break

    seen += batch.length
    await onPage(batch.map(mapSnapshot).filter((s) => !Number.isNaN(s.capturedAt.getTime())), { nextOffset: (page + 1) * PAGE_SIZE })
    console.log(`Wise Old Man import for "${username}": ${seen} snapshots so far...`)
    if (batch.length < PAGE_SIZE) break // last page
    if (page < MAX_PAGES - 1) await sleep(requestDelayMs())
  }
  return seen
}
