// Thin client for the official OSRS hiscores lite feed. No API key, it's a
// public endpoint Jagex also uses for the in-game hiscores widget.
// Each game mode has its own table; Hardcore Worlds (released 4 Nov 2026) is 'hardcore'. The feed has the same shape for both.
import { normalizeActivities } from '../utils/activities.js'

export const MODES = ['main', 'hardcore']
const HISCORES_URLS = {
  main: 'https://secure.runescape.com/m=hiscore_oldschool/index_lite.json',
  hardcore: 'https://secure.runescape.com/m=hiscore_oldschool_hardcore_mains/index_lite.json',
}
// The ironman tables, only read to tell which characters are ironmen (see accountType.service.js).
const TYPE_URLS = {
  main: HISCORES_URLS.main,
  ironman: 'https://secure.runescape.com/m=hiscore_oldschool_ironman/index_lite.json',
  hardcore: 'https://secure.runescape.com/m=hiscore_oldschool_hardcore_ironman/index_lite.json',
  ultimate: 'https://secure.runescape.com/m=hiscore_oldschool_ultimate/index_lite.json',
}
const MODE_NAMES = { main: 'OSRS hiscores', hardcore: 'Hardcore Worlds hiscores' }
export const cleanMode = (mode) => (mode === 'hardcore' ? 'hardcore' : 'main')

// Every trainable skill, in no particular order (the JSON feed is keyed by
// name, unlike the old CSV feed where order mattered).
export const SKILL_NAMES = [
  'Attack',
  'Defence',
  'Strength',
  'Hitpoints',
  'Ranged',
  'Prayer',
  'Magic',
  'Cooking',
  'Woodcutting',
  'Fletching',
  'Fishing',
  'Firemaking',
  'Crafting',
  'Smithing',
  'Mining',
  'Herblore',
  'Agility',
  'Thieving',
  'Slayer',
  'Farming',
  'Runecraft',
  'Hunter',
  'Construction',
  'Sailing',
]

export class PlayerNotFoundError extends Error {}

/** Hiscores couldn't be reached or are rate-limiting us, even after retrying. */
export class HiscoresUnavailableError extends Error {
  constructor(message) {
    super(message)
    this.status = 503
  }
}

const MAX_ATTEMPTS = 3
const REQUEST_TIMEOUT_MS = 15_000
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Seconds from a Retry-After header (numeric form only), capped so one slow
// response can't stall a whole sync run for long.
function retryAfterMs(res) {
  const n = Number(res.headers.get('retry-after'))
  return Number.isFinite(n) && n > 0 ? Math.min(n * 1000, 30_000) : null
}

// Fetches with a timeout and retries 429 / 5xx / network errors with
// exponential backoff + jitter. 404 (unknown player) and other 4xx are
// answers, not outages, so they return immediately.
async function fetchWithRetry(url) {
  let lastReason = 'unknown error'
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let wait = null
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      if (res.status !== 429 && res.status < 500) return res
      lastReason = `status ${res.status}`
      wait = retryAfterMs(res)
    } catch (err) {
      lastReason = err?.name === 'TimeoutError' ? 'request timed out' : `network error (${err?.message || err})`
    }
    if (attempt < MAX_ATTEMPTS) {
      const backoff = wait ?? 1000 * 3 ** (attempt - 1) // 1s, then 3s
      await sleep(backoff + Math.random() * 500)
    }
  }
  throw new HiscoresUnavailableError(`OSRS hiscores are unavailable right now (${lastReason}).`)
}

function normalizeEntry(entry) {
  return {
    level: entry?.level ?? 1,
    xp: Math.max(entry?.xp ?? 0, 0),
    rank: entry?.rank > 0 ? entry.rank : null,
  }
}

/**
 * The hiscores leave the Overall row unranked (level 0, 0 xp, no rank) for some accounts even though their skills have real xp (a player
 * can be ranked in Hunter but too low in the rest to make the overall table). Showing that as "Total XP 0" is wrong, so when the overall
 * is missing or below what the skills add up to, the totals are worked out from the skills instead: total xp is their sum and total level
 * is the sum of their levels. The rank stays empty, since it is not ranked. A real overall is never changed.
 */
export function completeOverall(overall, skills) {
  let xp = 0
  let level = 0
  for (const s of Object.values(skills)) {
    xp += s.xp
    level += s.level
  }
  if (overall.xp >= xp && overall.level >= level) return overall
  return { level: Math.max(overall.level, level), xp: Math.max(overall.xp, xp), rank: overall.rank }
}

/**
 * Fetches a single player's current hiscores and returns
 * { overall: {level, xp, rank}, skills: { [skillName]: {level, xp, rank} }, activities: { [name]: [score, rank] } }
 * (activities are the bosses, clues and minigames the player has a score in, see utils/activities.js).
 * Throws PlayerNotFoundError for an unknown/never-logged-in RSN.
 */
export async function fetchHiscores(username, mode = 'main', table = null) {
  const m = cleanMode(mode)
  // An ironman's ranks are their ranks among ironmen: the same character is on the normal table too, with a different (worse) rank in everything.
  // Their levels and xp are the same on both. One that is no longer on its ironman table falls back to the normal one.
  if (m === 'main' && table && TYPE_URLS[table] && table !== 'main') {
    try {
      return await readHiscores(username, 'main', TYPE_URLS[table], MODE_NAMES.main + ` (${table} table)`)
    } catch (err) {
      if (!(err instanceof PlayerNotFoundError)) throw err
    }
  }
  return readHiscores(username, m, HISCORES_URLS[m])
}

async function readHiscores(username, m, base, label = MODE_NAMES[m]) {
  const url = `${base}?player=${encodeURIComponent(username)}`
  const res = await fetchWithRetry(url)

  if (res.status === 404) {
    throw new PlayerNotFoundError(`"${username}" wasn't found on the ${label}.`)
  }
  if (!res.ok) {
    throw new Error(`${label} request failed with status ${res.status}.`)
  }

  const data = await res.json()
  const byName = Object.fromEntries((data.skills || []).map((s) => [s.name, s]))

  const skills = {}
  for (const name of SKILL_NAMES) {
    skills[name] = normalizeEntry(byName[name])
  }

  return {
    overall: completeOverall(normalizeEntry(byName.Overall), skills),
    skills,
    activities: normalizeActivities(data.activities),
  }
}

/** The overall XP a name has on one table ('main', 'ironman', 'hardcore' or 'ultimate' ironman), or null when it is not on it. */
export async function fetchTableXp(username, table) {
  const res = await fetchWithRetry(`${TYPE_URLS[table]}?player=${encodeURIComponent(username)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`The ${table} hiscores request failed with status ${res.status}.`)
  const data = await res.json()
  const byName = Object.fromEntries((data.skills || []).map((s) => [s.name, s]))
  const skills = Object.fromEntries(SKILL_NAMES.map((name) => [name, normalizeEntry(byName[name])]))
  return completeOverall(normalizeEntry(byName.Overall), skills).xp
}
