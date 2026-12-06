// Checks a method's requirements against what the planner knows about the player.
//
//  - skill levels come from the player's tracked levels (met / unmet), or "planned" when the plan itself trains that
//    skill that high;
//  - quests, diaries, gear and unlocks cannot be read from the hiscores, so they stay "unknown" until the player confirms
//    them ("I have this" / "I don't have this").
//
// ctx: { levels: { Skill: level } | null, planned: { Skill: targetLevel }, plannedQuests: [requirementId], confirmations: { requirementId: 'have' | 'missing' } }
// plannedQuests are quests the plan itself does first (a chosen quest shortcut), which cover a method that needs them.
import { requirementsFor } from '@/data/methodRequirements'
import { diaryAnswer } from '@/data/diaryIds'

export const MET = 'met'
export const UNMET = 'unmet'
export const UNKNOWN = 'unknown'
export const PLANNED = 'planned'
export const INFO = 'info'

const fullQuestId = (req) => (req.kind === 'quest' && req.partial ? req.id.replace(/:partial$/, '') : null)

/** The player's own answer for a requirement: 'have', 'missing' or null. Confirming a whole quest also covers a partial one. */
export function confirmationFor(req, confirmations = {}) {
  // A diary tier is also done when a higher tier of the region is, and the diary cape when every Elite tier is.
  if (req.kind === 'diary') return diaryAnswer(req.id, confirmations)
  const own = confirmations[req.id]
  if (own === 'have' || own === 'missing') return own
  const full = fullQuestId(req)
  if (full && confirmations[full] === 'have') return 'have'
  return null
}

/** The quests behind an item or unlock, each with whether the player has said they are done. */
export const questsBehind = (req, confirmations = {}) => (req.quests || []).map((qr) => ({ ...qr, done: confirmationFor(qr, confirmations) === 'have' }))
const questsDone = (req, confirmations) => questsBehind(req, confirmations).length > 0 && questsBehind(req, confirmations).every((x) => x.done)

export function requirementStatus(req, ctx = {}) {
  if (req.kind === 'note') return INFO
  if (req.kind === 'skill') {
    const level = ctx.levels?.[req.skill]
    if (!Number.isFinite(level)) return UNKNOWN
    if (level >= req.level) return MET
    return (ctx.planned?.[req.skill] || 0) >= req.level ? PLANNED : UNMET
  }
  const answer = confirmationFor(req, ctx.confirmations)
  if (answer === 'have') return MET
  // An unlock that quests alone give (a spellbook, an area) is covered once those quests are confirmed. An item still has to be confirmed itself.
  if (req.covers && answer !== 'missing' && questsDone(req, ctx.confirmations)) return MET
  if (req.kind === 'quest' && ctx.plannedQuests?.includes(fullQuestId(req) || req.id)) return PLANNED
  if (answer === 'missing') return UNMET
  return UNKNOWN
}

/**
 * Whether a method can be used. state: 'blocked' (something is confirmed missing), 'unconfirmed' (nothing missing but some
 * requirements are unknown), 'planned' (the only gaps are levels the plan itself trains), 'available'.
 */
export function methodAvailability(method, ctx = {}) {
  const items = requirementsFor(method).map((req) => ({ req, status: requirementStatus(req, ctx) }))
  const unmet = items.filter((i) => i.status === UNMET)
  const unknown = items.filter((i) => i.status === UNKNOWN)
  const planned = items.filter((i) => i.status === PLANNED)
  const state = unmet.length ? 'blocked' : unknown.length ? 'unconfirmed' : planned.length ? 'planned' : 'available'
  return { method, items, unmet, unknown, planned, state }
}

/** Ids of methods with a confirmed unmet requirement. Nothing is blocked on unknowns. */
export function blockedMethodIds(methods, ctx = {}) {
  const ids = []
  for (const m of methods) if (m.requirements && methodAvailability(m, ctx).state === 'blocked') ids.push(m.id)
  return ids.sort()
}

const questNote = (req) => (req.quests?.length ? ` It comes from ${req.quests.map((x) => x.label + (x.partial ? ' (started is enough)' : '')).join(' and ')}.` : '')

/**
 * Why a requirement is there, in one sentence, for the hover on its icon. The catalog only stores what each method needs,
 * so the reason is worded from the kind of requirement and the method's name.
 */
export function requirementReason(req, methodName = 'This method') {
  const m = methodName || 'This method'
  switch (req.kind) {
    case 'skill':
      return `${m} needs ${req.level} ${req.skill}. Below that level the game will not let you do it, so it has to be reached before this method can be used.`
    case 'quest':
      return req.partial
        ? `${m} relies on something that ${req.label.replace(/ \(partial\)$/, '')} unlocks part way through. You only need to have progressed that far, not finished it.`
        : `${m} relies on something that ${req.label} unlocks, such as an area, item or ability, so the quest has to be finished first.`
    case 'diary':
      return `${m} uses a reward from the ${req.label}, so that diary tier has to be done first.`
    case 'equipment':
      return `${m} will not work without ${req.label}. Have it in your inventory or equipped before you start.${questNote(req)}`
    case 'unlock':
      return `${m} needs access to ${req.label.replace(/ access$/i, '')}. It is an area, spell, guild or other unlock you have to have before this method is possible.${questNote(req)}`
    default:
      return `Not a hard requirement. A tip that makes ${m} smoother or faster.`
  }
}

/** Short human text for a requirement problem, e.g. "75 Attack" or "Monkey Madness II". */
export const unmetText = (availability) => availability.unmet.map((i) => i.req.label).join(', ')

export const CONFIRM_KEY = 'tickgains-planner-requirements-v1'
export const RESPECT_KEY = 'tickgains-planner-respect-requirements'
// Which character the answers are for, remembered in this browser (the answers themselves are saved and synced as one flat map, see below).
export const CHAR_KEY = 'tickgains-requirements-character'
/** The most answers kept in all: one set per character, so far more than a single player's. Matches the server. */
export const MAX_CONFIRMATIONS = 4000

// Every character keeps its own list of finished quests, diaries and gear. They live in the same flat map as before, so the account sync (and older
// versions of the site) keep working: the answers from before characters existed keep their plain ids ("quest:rune-mysteries"), and a character's are
// prefixed with the name ("pc:khint:quest:rune-mysteries"). 'inh:done' marks that the older answers were already handed to a character.
const CHAR_PREFIX = 'pc:'
export const INHERITED_ID = 'inh:done'

/** A player name as the key for their answers: RuneScape treats spaces, underscores and hyphens alike, and case does not matter. '' when it is not a name. */
export function characterKey(name) {
  const key = String(name || '').trim().toLowerCase().replace(/[ _-]+/g, '-').replace(/^-|-$/g, '')
  return /^[a-z0-9-]{1,12}$/.test(key) ? key : ''
}
const scopeOf = (id) => {
  if (id.startsWith(CHAR_PREFIX)) {
    const rest = id.slice(CHAR_PREFIX.length)
    const at = rest.indexOf(':')
    return at > 0 ? { char: rest.slice(0, at), id: rest.slice(at + 1) } : null
  }
  return id === INHERITED_ID ? null : { char: '', id }
}

/** One character's answers as plain ids; '' is the older, shared list (what someone with no character picked sees). */
export function viewFor(store = {}, char = '') {
  const out = {}
  for (const [id, v] of Object.entries(store)) {
    const s = scopeOf(id)
    if (s && s.char === char) out[s.id] = v
  }
  return out
}

/** The store with one character's answers replaced by `view`. An answer that is gone from the view is kept as 'unknown', so clearing it also clears it on other devices. */
export function withView(store = {}, char = '', view = {}) {
  const next = {}
  const prefix = char ? `${CHAR_PREFIX}${char}:` : ''
  for (const [id, v] of Object.entries(store)) {
    const s = scopeOf(id)
    if (!s || s.char !== char) next[id] = v
    else if (!(s.id in view)) next[id] = 'unknown'
  }
  for (const [id, v] of Object.entries(view)) next[`${prefix}${id}`] = v
  return next
}

/** The characters that have any answer of their own, in the order they were first saved. */
export function charactersIn(store = {}) {
  const seen = new Set()
  for (const [id, v] of Object.entries(store)) {
    const s = scopeOf(id)
    if (s?.char && v !== 'unknown') seen.add(s.char)
  }
  return [...seen]
}

/** A stored name for showing, when the player's own spelling is not at hand: "arena-test" -> "Arena Test". */
export const prettyCharacter = (key) => String(key || '').split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')

/**
 * What a character starts with the first time they are used: the answers from before characters existed go to the first one (most people have one
 * account, and it is theirs), once. Returns the store unchanged when there is nothing to hand over or it was already handed over.
 */
export function inheritOlderAnswers(store = {}, char = '') {
  if (!char || INHERITED_ID in store || charactersIn(store).includes(char)) return store
  const older = viewFor(store, '')
  if (!Object.values(older).some((v) => v !== 'unknown')) return store
  return { ...withView(store, char, older), [INHERITED_ID]: 'have' }
}

/** Keeps only valid answers for plausible requirement ids. 'unknown' is kept so that clearing an answer also clears it on other devices. */
export function cleanConfirmations(raw) {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [id, v] of Object.entries(raw)) {
    if ((v === 'have' || v === 'missing' || v === 'unknown') && /^[a-z]+:[a-z0-9:'-]{1,80}$/.test(id) && Object.keys(out).length < MAX_CONFIRMATIONS) out[id] = v
  }
  return out
}

/**
 * The marker for a step in a route whose method has a missing or unconfirmed requirement, or null when there is nothing to flag.
 * { state: 'blocked' | 'unconfirmed', text, items }: `items` are the requirements still open (missing first, then not confirmed, then what the plan trains).
 */
export function routeFlag(method, ctx) {
  if (!method?.requirements || !ctx) return null
  const a = methodAvailability(method, ctx)
  if (a.state !== 'blocked' && a.state !== 'unconfirmed') return null
  const items = [...a.unmet, ...a.unknown, ...a.planned]
  return a.state === 'blocked'
    ? { state: 'blocked', text: `Missing requirement: ${unmetText(a)}`, method: method.name, items }
    : { state: 'unconfirmed', text: 'Some requirements are not confirmed yet', method: method.name, items }
}
