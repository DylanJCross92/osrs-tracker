import crypto from 'node:crypto'

// What the TickGains RuneLite plugin may send, and the keys it signs in with. Pure: the database side is services/runeliteSync.service.js.

export const KEY_PREFIX = 'tg_'
export const newSyncKey = () => KEY_PREFIX + crypto.randomBytes(24).toString('base64url')
export const hashValue = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')

/** The key from an `Authorization: Bearer tg_…` header, or '' when there is not one that could be ours. */
export function keyFromHeader(header) {
  const m = /^Bearer\s+(tg_[A-Za-z0-9_-]{32})$/.exec(String(header || '').trim())
  return m ? m[1] : ''
}

export const MAX_CHARACTERS = 30
const MAX_QUESTS = 400
const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
const QUEST_STATES = new Set(['not_started', 'in_progress', 'finished'])
const DIARY_REGIONS = ['ardougne', 'desert', 'falador', 'fremennik', 'kandarin', 'karamja', 'kourend-kebos', 'lumbridge-draynor', 'morytania', 'varrock', 'western-provinces', 'wilderness']
// The game's account type number (varbit 1777), in order.
const ACCOUNT_TYPES = ['regular', 'ironman', 'ultimate', 'hardcore', 'group', 'hardcore_group', 'unranked_group']

export class SyncPayloadError extends Error {}

/**
 * Checks one sync from the plugin and returns { accountKey, name, data }. accountKey is a hash of the game's account hash, so the same character is
 * recognised after a name change and the raw number is never stored. Throws SyncPayloadError with a message fit to show in the game chat.
 */
export function cleanSync(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyncPayloadError('That sync could not be read.')
  if (body.v !== 1) throw new SyncPayloadError('This version of the TickGains plugin is not supported. Update it and try again.')
  const hash = String(body.accountHash ?? '')
  if (!/^-?\d{1,20}$/.test(hash) || hash === '-1' || hash === '0') throw new SyncPayloadError('That sync did not say which character it is for.')
  const name = typeof body.name === 'string' ? body.name.replace(/ /g, ' ').trim() : ''
  if (!NAME_RE.test(name)) throw new SyncPayloadError('That sync did not have a valid player name.')

  if (!body.quests || typeof body.quests !== 'object' || Array.isArray(body.quests)) throw new SyncPayloadError('That sync had no quests in it.')
  const quests = {}
  const questNames = Object.keys(body.quests).sort()
  if (!questNames.length || questNames.length > MAX_QUESTS) throw new SyncPayloadError('That sync had no quests in it.')
  for (const q of questNames) {
    const state = body.quests[q]
    if (q.length > 100 || !QUEST_STATES.has(state)) continue
    quests[q] = state
  }

  const diaries = {}
  const sent = body.diaries && typeof body.diaries === 'object' ? body.diaries : {}
  for (const region of DIARY_REGIONS) {
    const tiers = sent[region]
    if (Array.isArray(tiers) && tiers.length === 4 && tiers.every((t) => typeof t === 'boolean')) diaries[region] = tiers.slice()
  }

  const points = Number.isInteger(body.questPoints) && body.questPoints >= 0 && body.questPoints < 10_000 ? body.questPoints : null
  return {
    accountKey: hashValue(hash),
    name,
    data: { quests, diaries, questPoints: points, accountType: ACCOUNT_TYPES[body.accountType] || null },
  }
}

export const MAX_HISTORY = 60
const MAX_NAMES = 40
const TIER_NAMES = ['Easy', 'Medium', 'Hard', 'Elite']
const REGION_NAMES = {
  ardougne: 'Ardougne', desert: 'Desert', falador: 'Falador', fremennik: 'Fremennik', kandarin: 'Kandarin', karamja: 'Karamja', 'kourend-kebos': 'Kourend & Kebos',
  'lumbridge-draynor': 'Lumbridge & Draynor', morytania: 'Morytania', varrock: 'Varrock', 'western-provinces': 'Western Provinces', wilderness: 'Wilderness',
}
// The game counts each part of Recipe for Disaster as a quest of its own; the site counts the one quest.
const ownQuests = (data) => Object.entries(data.quests || {}).filter(([name]) => !name.startsWith('Recipe for Disaster - '))
const tiersDone = (data) => Object.values(data.diaries || {}).reduce((n, tiers) => n + tiers.filter(Boolean).length, 0)

/**
 * One line of a character's sync history: what this sync brought that the last one did not. `prev` is { name, data }, or null for the first sync.
 * A sync that brought nothing new is { at, same: 1 }.
 */
export function historyEntry(prev, name, data, at) {
  if (!prev) {
    return { at, first: { quests: ownQuests(data).filter(([, s]) => s === 'finished').length, diaries: tiersDone(data), questPoints: data.questPoints ?? null } }
  }
  const entry = { at }
  const before = prev.data.quests || {}
  const finished = []
  const started = []
  for (const [quest, state] of ownQuests(data)) {
    // A quest the last sync did not mention is one the game has just added, not something the player did.
    if (!(quest in before) || before[quest] === state) continue
    if (state === 'finished') finished.push(quest)
    else if (state === 'in_progress' && before[quest] === 'not_started') started.push(quest)
  }
  if (finished.length) entry.finished = finished.slice(0, MAX_NAMES)
  if (started.length) entry.started = started.slice(0, MAX_NAMES)
  const diaries = []
  for (const [region, tiers] of Object.entries(data.diaries || {})) {
    const was = prev.data.diaries?.[region]
    if (!was) continue
    tiers.forEach((done, i) => done && !was[i] && diaries.push(`${REGION_NAMES[region]} ${TIER_NAMES[i]}`))
  }
  if (diaries.length) entry.diaries = diaries.slice(0, MAX_NAMES)
  const points = prev.data.questPoints
  if (Number.isInteger(points) && Number.isInteger(data.questPoints) && points !== data.questPoints) entry.questPoints = [points, data.questPoints]
  if (prev.name !== name) entry.renamed = [prev.name, name]
  return Object.keys(entry).length === 1 ? { at, same: 1 } : entry
}

/** The history with a new line on top, newest first. Logins that brought nothing new share one line, so they never push real progress off the end. */
export function addToHistory(history, entry) {
  const list = Array.isArray(history) ? history : []
  if (entry.same && list[0]?.same) return [{ at: entry.at, same: list[0].same + 1 }, ...list.slice(1)]
  return [entry, ...list].slice(0, MAX_HISTORY)
}

/** How long after a name change in the game the plugin keeps trying to move the TickGains profile to the new name (the hiscores can take a while to list it). */
export const RENAME_WINDOW_DAYS = 30

/** The newest name change in a character's sync history that is still recent enough to act on: [oldName, newName], or null. */
export function pendingRename(history, now = Date.now()) {
  for (const e of Array.isArray(history) ? history : []) {
    if (!Array.isArray(e?.renamed) || e.renamed.length !== 2) continue
    if (now - new Date(e.at).getTime() > RENAME_WINDOW_DAYS * 86_400_000) return null
    const [from, to] = e.renamed.map(String)
    return from.toLowerCase() === to.toLowerCase() ? null : [from, to]
  }
  return null
}

/** What the account page says about one synced character. */
export function summarise(row) {
  const data = row.data || {}
  const quests = ownQuests(data)
  const firstSyncedAt = new Date(row.first_synced_at || row.changed_at).toISOString()
  // A character synced before history was kept still has its first line.
  const history = row.history?.length ? row.history : [historyEntry(null, row.display_name, data, firstSyncedAt)]
  const lastChange = (...keys) => history.find((e) => keys.some((k) => e[k]))?.at || firstSyncedAt
  return {
    id: row.id,
    name: row.display_name,
    questsDone: quests.filter(([, state]) => state === 'finished').length,
    questsTotal: quests.length,
    questPoints: data.questPoints ?? null,
    diariesDone: tiersDone(data),
    history,
    firstSyncedAt,
    updated: { quests: lastChange('finished', 'started'), diaries: lastChange('diaries'), questPoints: lastChange('questPoints') },
    accountType: data.accountType ?? null,
    quests: data.quests || {},
    diaries: data.diaries || {},
    changedAt: new Date(row.changed_at).toISOString(),
    syncedAt: new Date(row.synced_at).toISOString(),
  }
}
