// Commands typed into the planner's search box that do more than name one goal: several things in one line ("99 mining, 80 slayer, dragon slayer 2"),
// a way to train ("99 mining motherlode"), money ("make 50m", "afford twisted bow"), time ("99 fishing in 2 weeks", "what can I do in 10 hours"),
// whole-account goals ("max", "total level 2000", "combat 100", "quest cape") and settings ("4 h a day", "ironman", "f2p").
// Pure, so it is easy to test. Like the other readers of the box, a line is only taken as a command when every part of it is understood:
// anything else is an ordinary search, so a quest or item name is never taken for one.
import { MAX_COMBAT_LEVEL, combatLevel } from '@/utils/combat'
import { ITEM_GOALS } from '@/data/itemGoals'
import { QUEST_CAPE, getQuest } from '@/data/quests'
import { QUEST_LIST } from '@/data/questList'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'
import { AFK_WORDS, LOW_EFFORT, searchIntent } from '@/utils/searchIntent'
import { goalText } from '@/utils/smartProfile'
import { amountFor, goalTokens, parseTypedGoals, skillsFor } from '@/utils/typedGoals'

const MAX_PLAY_HOURS = 24
const MIN_PLAY_HOURS = 0.5
const MIN_MONEY = 1_000_000
const MAX_MONEY = 100_000_000_000
const TOTAL_MAX = SKILL_NAMES.length * 99
const COMBAT_SKILLS = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic']
const START_LEVEL = { Hitpoints: 10 }

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------------------------------------------------------
const ROMAN = { i: '1', ii: '2', iii: '3', iv: '4', v: '5' }
/** "Dragon Slayer II" and "dragon slayer 2" read the same: lower case, no punctuation, a last numeral as a digit. */
export function nameKey(text) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  if (words.length > 1 && ROMAN[words[words.length - 1]]) words[words.length - 1] = ROMAN[words[words.length - 1]]
  return words.join(' ')
}
const LEAD = /^(?:please\s+)?(?:(?:i\s+)?want\s+(?:to\s+)?|let'?s\s+)?(?:(?:finish|complete|do|start|get|obtain|unlock|chase|add|plan|train)\s+)?(?:the\s+|a\s+|an\s+)?/

let nameIndex = null
function names() {
  if (nameIndex) return nameIndex
  const quests = new Map()
  for (const q of QUEST_LIST) if (getQuest(q.slug)) quests.set(nameKey(q.name), q)
  quests.set('quest cape', { name: 'Quest cape', slug: QUEST_CAPE })
  const items = new Map()
  for (const i of ITEM_GOALS) {
    if (i.variantOf) continue
    items.set(nameKey(i.name), i)
    items.set(nameKey(i.name.replace(/\s*\(.*?\)\s*/g, ' ')), i)
  }
  nameIndex = { quests, items }
  return nameIndex
}
const without = (text, re) => text.replace(re, ' ').replace(/\s+/g, ' ').trim()

/** The quest or item a piece of text names exactly (or, with `prefix`, the start of one name that no other begins with), or null. */
function nameFor(text, prefix) {
  const said = nameKey(without(text.toLowerCase(), LEAD))
  if (!said && !text.trim()) return null
  const { quests, items } = names()
  const tries = [nameKey(text), said, said.replace(/ quests?$/, '')]
  for (const t of tries) {
    if (quests.has(t)) return { kind: 'quest', quest: quests.get(t) }
    if (items.has(t)) return { kind: 'item', item: items.get(t) }
  }
  if (!prefix || said.length < 5) return null
  const found = []
  for (const [k, q] of quests) if (k.startsWith(`${said} `)) found.push({ kind: 'quest', quest: q })
  for (const [k, i] of items) if (k.startsWith(`${said} `) && !found.some((f) => f.item === i)) found.push({ kind: 'item', item: i })
  return found.length === 1 ? found[0] : null
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Settings and time: pulled out of a part before the rest is read
// ---------------------------------------------------------------------------------------------------------------------------------------------
const NUM = '(\\d+(?:\\.\\d+)?)'
const HRS = '(?:h|hr|hrs|hour|hours)'
const PER_DAY = [
  new RegExp(`\\b(?:(?:at|for|with|do|doing|play|playing|have|spend|spending|about|around)\\s+)*${NUM}\\s*${HRS}\\s*(?:a|per|each|every|/)\\s*(?:day|d)\\b`),
  new RegExp(`\\b${NUM}\\s*${HRS}\\s*daily\\b`),
  new RegExp(`\\b(?:set\\s+)?(?:my\\s+)?(?:play\\s*time|hours(?:\\s+a\\s+day|\\s+per\\s+day)?)\\s*(?:to|at|=|:|of)\\s*${NUM}\\b`),
]
const DEADLINE = new RegExp(
  `\\b(?:in|within|inside|over|under|during)\\s+(?:the\\s+next\\s+|about\\s+|around\\s+|just\\s+|less\\s+than\\s+)?(?:${NUM}|(a|an|one))\\s*(hours?|hrs?|h|days?|d|weeks?|wks?|w|months?|mos?)\\b`,
)
const ACCOUNT = [
  [/\b(?:hard\s*core|hc)\s*(?:ironman|iron\s*man|im)\b|\bhcim\b/, { iron: true, ironKind: 'hardcore' }],
  [/\b(?:ultimate|ult)\s*(?:ironman|iron\s*man|im)\b|\buim\b/, { iron: true, ironKind: 'ultimate' }],
  [/\bgroup\s*(?:ironman|iron\s*man|im)\b|\bgim\b/, { iron: true, ironKind: 'group' }],
  [/\b(?:ironman|iron\s*man|ironmen)\b/, { iron: true, ironKind: 'standard' }],
  [/\b(?:f2p|free[\s-]*to[\s-]*play)\b/, { members: false }],
  [/\b(?:p2p|members?|membership|pay[\s-]*to[\s-]*play)\b/, { members: true }],
  [/\b(?:main|main\s+account|regular\s+account|normal\s+account)\b/, { iron: false }],
  [/\b(?:level\s*3\s*skiller|skiller|skilling\s+account)\b/, { build: 'skiller' }],
  [/\b(?:1\s*defen[cs]e\s*pure|defen[cs]e\s*pure|pure)\b/, { build: 'pure' }],
  [/\b(?:zerker|berserker)\b/, { build: 'zerker' }],
]
const ACCOUNT_TEXT = { hardcore: 'Hardcore ironman', ultimate: 'Ultimate ironman', group: 'Group ironman', standard: 'Ironman' }
const BUILD_TEXT = { skiller: 'Level 3 skiller', pure: '1 Defence pure', zerker: 'Zerker', main: 'Any build' }

export function accountText(patch) {
  const out = []
  if (patch.iron === true) out.push(ACCOUNT_TEXT[patch.ironKind] || 'Ironman')
  else if (patch.iron === false) out.push('Main account')
  if ('members' in patch) out.push(patch.members ? 'Members' : 'Free-to-play')
  if (patch.build) out.push(BUILD_TEXT[patch.build])
  return out
}

function hoursFrom(text) {
  for (const re of PER_DAY) {
    const m = re.exec(text)
    if (m) return { hours: Number(m[1]), rest: without(text, new RegExp(re.source)) }
  }
  return null
}
function deadlineFrom(text) {
  const m = DEADLINE.exec(text)
  if (!m) return null
  const n = m[1] != null ? Number(m[1]) : 1
  const unit = m[3][0]
  const rest = without(text, DEADLINE)
  if (unit === 'h') return { deadline: { playHours: n }, text: `${n} h of play`, rest }
  const days = unit === 'w' ? n * 7 : unit === 'm' ? n * 30 : n
  return { deadline: { days }, text: `${n} ${unit === 'w' ? 'week' : unit === 'm' ? 'month' : 'day'}${n === 1 ? '' : 's'}`, rest }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Money
// ---------------------------------------------------------------------------------------------------------------------------------------------
const GP_UNIT = { k: 1e3, m: 1e6, mil: 1e6, million: 1e6, b: 1e9, bil: 1e9, billion: 1e9 }
const MONEY_VERB = '(?:(?:i\\s+)?(?:want\\s+to\\s+|need\\s+to\\s+|would\\s+like\\s+to\\s+)?(?:make|earn|farm|get|raise|grind|gain|have)\\s+)'
const MONEY_TAIL = '(?:\\s+(?:while|as)\\s+(?:i\\s+)?(?:am\\s+)?(?:training|skilling|levelling|leveling|train|level|playing))?'
const MONEY_AMOUNT = `${NUM}\\s*(k|mil|million|bil|billion|m|b)?`
const MONEY_RES = [
  // make 50m / earn 100m gp while training
  new RegExp(`^${MONEY_VERB}${MONEY_AMOUNT}(?:\\s*(?:gp|gold|coins))?${MONEY_TAIL}$`),
  // 50m gp
  new RegExp(`^${MONEY_AMOUNT}\\s*(?:gp|gold|coins)${MONEY_TAIL}$`),
  // money plan 50m / gp goal 50m
  new RegExp(`^(?:money|gp|gold|cash|profit)\\s*(?:plan|goal|target|aim)?\\s*(?:of\\s+|for\\s+)?${MONEY_AMOUNT}$`),
]
function moneyFrom(text) {
  for (const re of MONEY_RES) {
    const m = re.exec(text)
    // "make 50" says no amount of money: it needs a unit (50m) or the word gp
    if (!m || (!m[2] && !/\b(?:gp|gold|coins)\b/.test(text))) continue
    const gp = Math.round(Number(m[1]) * (m[2] ? GP_UNIT[m[2]] : 1))
    return { gp }
  }
  return null
}
const AFFORD = /^(?:afford|buy|save\s+up\s+for|save\s+for|earn\s+enough\s+for|make\s+enough\s+(?:money\s+|gp\s+)?for|make\s+(?:money|gp)\s+for|gp\s+for|money\s+for)\s+(.+)$/

// ---------------------------------------------------------------------------------------------------------------------------------------------
// What can be done in some time
// ---------------------------------------------------------------------------------------------------------------------------------------------
const BUDGET_WORDS = new Set([
  'what', 'whats', 'can', 'could', 'should', 'i', 'do', 'does', 'get', 'got', 'done', 'finish', 'goals', 'goal', 'things', 'thing', 'anything', 'something',
  'to', 'a', 'for', 'with', 'achieve', 'complete', 'reach', 'fit', 'fits', 'my', 'me', 'have', 'there', 'is', 'are', 'time', 'spare', 'quick', 'quickest', 'show',
  'easy', 'train', 'training', 'skills', 'skill', 'level', 'levels', 'up', 'plan', 'plans', 'work', 'on', 'next', 'the',
])
const BUDGET_KEY = new Set(['what', 'whats', 'anything', 'something', 'show', 'goals', 'goal', 'things', 'thing', 'fits', 'fit', 'can', 'could', 'finish', 'achieve', 'complete'])

// ---------------------------------------------------------------------------------------------------------------------------------------------
// Whole-account goals
// ---------------------------------------------------------------------------------------------------------------------------------------------
const TOTAL_RES = [/^total(?:\s*level|\s*lvl)?\s*(?:of\s+|to\s+)?(\d{3,4})$/, /^(\d{3,4})\s*total(?:\s*level|\s*lvl)?$/]
const COMBAT_RES = [/^(?:combat|cmb|cb)(?:\s*level|\s*lvl|\s*lv)?\s*(?:of\s+|to\s+)?(\d{2,3})$/, /^(\d{2,3})\s*(?:combat|cmb|cb)(?:\s*level|\s*lvl|\s*lv)?$/]

const levelOf = (levels, skill) => levels?.[skill] ?? START_LEVEL[skill] ?? 1
const xpGap = (skill, level) => xpAtLevel(level + 1) - xpAtLevel(level)

/** The skills to raise for a total level: the cheapest next level in XP, again and again, until the total is reached. */
function totalGoals(target, levels, skip) {
  const now = Object.fromEntries(SKILL_NAMES.map((s) => [s, levelOf(levels, s)]))
  const open = SKILL_NAMES.filter((s) => !skip.has(s))
  const sum = () => SKILL_NAMES.reduce((t, s) => t + now[s], 0)
  const from = sum()
  const start = { ...now }
  const reachable = from + open.reduce((t, s) => t + (99 - now[s]), 0)
  if (target <= from) return { from, goals: [], reached: true }
  if (target > reachable) return { from, goals: [], over: reachable }
  while (sum() < target) {
    let best = null
    for (const s of open) if (now[s] < 99 && (!best || xpGap(s, now[s]) < xpGap(best, now[best]))) best = s
    now[best]++
  }
  return { from, goals: open.filter((s) => now[s] > start[s]).map((skill) => ({ skill, level: now[skill] })), reached: false }
}

const floatCombat = (l) => 0.25 * (l.Defence + l.Hitpoints + Math.floor(l.Prayer / 2)) + 0.325 * Math.max(l.Attack + l.Strength, Math.floor(l.Ranged * 1.5), Math.floor(l.Magic * 1.5))

/** The skills to raise for a combat level: the step that adds the most combat for its XP, until the level is reached. */
function combatGoals(target, levels, skip) {
  const now = Object.fromEntries(COMBAT_SKILLS.map((s) => [s, levelOf(levels, s)]))
  const start = { ...now }
  const from = combatLevel(now)
  if (target <= from) return { from, goals: [], reached: true }
  const open = COMBAT_SKILLS.filter((s) => !skip.has(s))
  for (let guard = 0; guard < 700 && combatLevel(now) < target; guard++) {
    const base = floatCombat(now)
    let best = null
    for (const s of open) {
      for (const k of [1, 2, 3]) {
        if (now[s] + k > 99) break
        const gain = floatCombat({ ...now, [s]: now[s] + k }) - base
        if (gain <= 0) continue
        const cost = xpAtLevel(now[s] + k) - xpAtLevel(now[s])
        const score = gain / cost
        if (!best || score > best.score) best = { s, k, score }
      }
    }
    if (!best) break
    now[best.s] += best.k
  }
  if (combatLevel(now) < target) return { from, goals: [], over: combatLevel(now) }
  return { from, goals: open.filter((s) => now[s] > start[s]).map((skill) => ({ skill, level: now[skill] })), reached: false }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// A way to train
// ---------------------------------------------------------------------------------------------------------------------------------------------
const stem = (w) => (w.length > 3 ? w.replace(/s$/, '') : w)
const METHOD_FILLER = new Set(['with', 'via', 'using', 'use', 'by', 'at', 'from', 'through', 'on', 'method', 'way', 'the', 'a', 'an', 'my', 'i', 'want', 'train', 'training', 'level', 'levelling', 'leveling', 'xp', 'exp', 'to', 'for', 'get', 'reach', 'hit', 'goal'])
let methodIndex = null
const methodTokens = (m) => {
  methodIndex ||= new Map()
  if (!methodIndex.has(m.id)) methodIndex.set(m.id, nameKey(m.name).split(' ').map(stem))
  return methodIndex.get(m.id)
}
// Everything a method says about itself: its name, what it is and what it needs.
const describedIndex = new Map()
const describedTokens = (m) => {
  if (!describedIndex.has(m.id)) describedIndex.set(m.id, nameKey(`${m.name} ${m.description || ''} ${m.requirements || ''}`).split(' ').filter(Boolean).map(stem))
  return describedIndex.get(m.id)
}
// More than one method fits: they are all listed, each with the line to type to pick it, so the player decides. Better too many than too few.
function chooseMethod(skill, rest, methods, amountWords, idle) {
  const label = skill || (new Set(methods.map((m) => m.skill)).size === 1 ? methods[0].skill : '')
  return {
    problem: idle && !rest.length ? `Pick an AFK or low effort ${label ? `${label} ` : ''}way to train.` : `More than one ${label ? `${label} ` : ''}method fits "${rest.join(' ')}". Pick the one you want.`,
    choices: methods.map((m) => ({ id: m.id, name: m.name, skill: m.skill, say: `${amountWords.join(' ')} ${m.skill} with ${m.name}`.trim() })),
  }
}
const wordFits = (word, tokens) => tokens.some((t) => t === word || (word.length >= 3 && t.startsWith(word)))

/** { skill, level | xp, method } for "99 mining motherlode" or "teak trees"; { problem } when more than one way fits; null when it is not this kind of line. */
function methodFrom(text) {
  // A method's whole name ("Slayer tasks") is that method, when no other has the same name.
  const exact = TRAINING_METHODS.filter((m) => nameKey(m.name) === nameKey(text.replace(/\b(?:via|using|with)\b/g, ' ')))
  if (exact.length === 1) return { skill: exact[0].skill, method: exact[0].id, via: exact[0].name, minLevel: exact[0].minLevel }
  if (exact.length > 1) return null
  const words = goalTokens(text.replace(/\b(?:via|using|with)\b/g, ' ').replace(LOW_EFFORT, ' afk '))
  const amounts = []
  const amountWords = []
  const skills = []
  const rest = []
  // "afk" (or "low effort", "idle") asks for the ways that need little attention: the AFK ones and the low effort ones.
  let idle = false
  for (const w of words) {
    const amount = amountFor(w)
    if (amount) {
      amounts.push(amount)
      amountWords.push(w)
    }
    else if (METHOD_FILLER.has(w)) continue
    else if (AFK_WORDS.has(w)) idle = true
    else {
      const named = skillsFor(w)
      if (named?.length === 1 && !skills.includes(named[0])) skills.push(named[0])
      else rest.push(w)
    }
  }
  if ((!rest.length && !(idle && skills.length === 1)) || amounts.length > 1 || skills.length > 1) return null
  const asked = rest.map((w) => stem(w))
  let pool = TRAINING_METHODS.filter((m) => !skills.length || m.skill === skills[0])
  if (idle) {
    pool = pool.filter((m) => m.intensity === 'AFK' || m.intensity === 'Low')
    if (!pool.length) return null
    // Only the words of the line: "99 mining afk" lists every idle way, "99 mining afk motherlode" the idle ones that fit the rest.
    if (!asked.length) return pool.length === 1 ? { skill: pool[0].skill, ...(amounts[0] || {}), method: pool[0].id, via: pool[0].name, minLevel: pool[0].minLevel } : chooseMethod(skills[0], rest, pool, amountWords, true)
  }
  const fits = pool.filter((m) => asked.every((w) => wordFits(w, methodTokens(m))))
  // The words may be in what the method is, not in its name ("crossbow" for the bolts): with a skill named, every method that mentions them is offered to choose from.
  if (!fits.length) {
    if (!skills.length) return null
    const mentions = pool.filter((m) => asked.every((w) => wordFits(w, describedTokens(m))))
    return mentions.length ? chooseMethod(skills[0], rest, mentions, amountWords) : null
  }
  // With no skill named a short common word ("make") is not enough to go on: it needs a long word or two.
  if (!skills.length && rest.length < 2 && !rest.some((w) => w.length >= 6)) return null
  // The shortest name is the plain way ("Teak trees" beside "Teak trees (2-tick)"), unless another is just as short.
  // Every word of a name typed is that method, even when a shorter name is inside it ("enchant dragonstone dragon bolts" is not "enchant dragonstone bolts").
  const whole = fits.filter((m) => methodTokens(m).length === asked.length)
  if (whole.length === 1) return { skill: whole[0].skill, ...(amounts[0] || {}), method: whole[0].id, via: whole[0].name, minLevel: whole[0].minLevel }
  const shortest = Math.min(...fits.map((m) => methodTokens(m).length))
  const plain = fits.filter((m) => methodTokens(m).length === shortest)
  if (plain.length !== 1) {
    if (!skills.length) return null
    return chooseMethod(skills[0], rest, fits, amountWords)
  }
  const m = plain[0]
  return { skill: m.skill, ...(amounts[0] || {}), method: m.id, via: m.name, minLevel: m.minLevel }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// One part of the line
// ---------------------------------------------------------------------------------------------------------------------------------------------
const goalPhrase = (g) => (g.xp ? `${g.skill} to ${goalText(g.xp).replace(/K$/, 'K')} XP` : g.level ? `${g.skill} to ${g.level}` : `${g.skill} to its next milestone`) + (g.via ? ` with ${g.via}` : '')

/** What one part of the line asks for, or null when it is not understood. `ctx` is { levels, skip, prefix }. */
function readPart(raw, ctx) {
  const out = { goals: [], base: null, quests: [], items: [], phrases: [] }
  let text = raw.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!text) return null
  let touched = false

  const perDay = hoursFrom(text)
  if (perDay) {
    if (perDay.hours < MIN_PLAY_HOURS || perDay.hours > MAX_PLAY_HOURS) return { problem: `Hours a day go from ${MIN_PLAY_HOURS} to ${MAX_PLAY_HOURS}.` }
    out.hours = Math.round(perDay.hours * 2) / 2
    out.phrases.push(`${out.hours} h a day`)
    text = perDay.rest
    touched = true
  }
  const dl = deadlineFrom(text)
  if (dl) {
    out.deadline = dl.deadline
    out.phrases.push(`within ${dl.text}`)
    text = dl.rest
    touched = true
  }

  const content = (t) => readContent(t, ctx)
  let found = t0(text) ? { empty: true } : content(text)
  // Account words come out only when the rest cannot be read with them in ("pure" is also a Runecraft essence, "main" a word in a name).
  if (!found) {
    let rest = text
    const patch = {}
    for (const [re, p] of ACCOUNT) {
      if (re.test(rest)) {
        Object.assign(patch, p)
        rest = without(rest, new RegExp(re.source, 'g'))
      }
    }
    if (Object.keys(patch).length) {
      const inner = t0(rest) ? { empty: true } : content(rest)
      if (inner) {
        found = inner
        out.account = patch
        out.phrases.push(...accountText(patch))
        touched = true
      }
    }
  }
  if (!found) return null
  if (found.problem) return found
  if (found.budget && !dl) return null
  if (found.empty && !touched) return null

  if (found.goals) out.goals.push(...found.goals)
  if (found.base) out.base = found.base
  if (found.quest) out.quests.push(found.quest.slug)
  if (found.item) out.items.push(found.item.id)
  if (found.money) out.money = found.money
  if (found.afford) out.afford = found.afford
  if (found.budget) out.budget = dl.deadline
  if (found.derived) out.derived = found.derived
  if (found.phrase) out.phrases.unshift(found.phrase)
  if (found.single) out.single = true
  return out
}
// Nothing but joining words is left once the settings are out ("i want to play 4 hours a day").
const LEFTOVER = /\b(?:i|im|me|my|only|just|about|around|can|could|will|would|want|to|and|also|plus|with|at|for|play|playing|have|do|doing|spend|spending|set|a|an|the|please|account|on|as)\b|['’]/g
const t0 = (text) => !text.replace(LEFTOVER, ' ').trim()

/** The goal, quest, item, money or time budget a piece of text (settings already taken out) asks for. */
function readContent(text, ctx) {
  const said = text.replace(/\s+/g, ' ').trim()
  if (!said) return null

  // What can be done in some time: only filler words are left beside the time
  const words = said.split(/[^a-z0-9']+/).filter(Boolean)
  if (words.length && words.every((w) => BUDGET_WORDS.has(w)) && words.some((w) => BUDGET_KEY.has(w))) return { budget: true, phrase: 'Goals that fit the time' }

  const money = moneyFrom(said)
  if (money) {
    if (money.gp < MIN_MONEY || money.gp > MAX_MONEY) return { problem: `A money plan aims for ${goalText(MIN_MONEY)} to ${goalText(MAX_MONEY)} gp.` }
    return { money: money.gp, phrase: `Earn ${goalText(money.gp)} gp while training` }
  }

  const buy = AFFORD.exec(said)
  if (buy) {
    const named = nameFor(buy[1], true)
    return named?.kind === 'item' ? { afford: named.item.id, phrase: `Afford ${named.item.name.replace(/\s*\(.*?\)/, '')}` } : null
  }

  const total = TOTAL_RES.map((re) => re.exec(said)).find(Boolean)
  if (total) {
    const target = Number(total[1])
    if (target > TOTAL_MAX) return { problem: `The highest total level is ${TOTAL_MAX}.` }
    const r = totalGoals(target, ctx.levels, ctx.skip)
    if (r.over) return { problem: `Your account can reach a total level of ${r.over}, not ${target}.` }
    return { goals: r.goals, phrase: `Total level ${target}, the cheapest levels first`, derived: { kind: 'total', target, from: r.from, reached: r.reached } }
  }
  const combat = COMBAT_RES.map((re) => re.exec(said)).find(Boolean)
  if (combat) {
    const target = Number(combat[1])
    if (target > MAX_COMBAT_LEVEL) return { problem: `The highest combat level is ${MAX_COMBAT_LEVEL}.` }
    const r = combatGoals(target, ctx.levels, ctx.skip)
    if (r.over != null) return { problem: `Your account can reach combat level ${r.over}, not ${target}.` }
    return { goals: r.goals, phrase: `Combat level ${target}`, derived: { kind: 'combat', target, from: r.from, reached: r.reached } }
  }

  // "afk training", "easy quests" and the like are suggestions, which the box answers on its own
  if (searchIntent(said)) return null

  const typed = parseTypedGoals(said)
  if (typed) {
    const goals = typed.goals.map((g) => ({ ...g }))
    return { goals, base: typed.base, phrase: typed.base ? `Every skill to ${typed.base}` : goals.map(goalPhrase).join(', ') }
  }

  const named = nameFor(said, ctx.prefix)
  if (named?.kind === 'quest') return { quest: named.quest, phrase: named.quest.slug === QUEST_CAPE ? 'Quest cape' : `Quest: ${named.quest.name}`, single: true }
  if (named?.kind === 'item') return { item: named.item, phrase: `Item: ${named.item.name.replace(/\s*\(.*?\)/, '')}`, single: true }

  const way = methodFrom(said)
  if (way?.problem) return way
  if (way) return { goals: [way], phrase: goalPhrase(way) }
  return null
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// The whole line
// ---------------------------------------------------------------------------------------------------------------------------------------------
const SPLIT = /\s*(?:,|;|\s\+\s|\sthen\s|\s&\s)\s*/

function readSegment(raw, ctx) {
  const whole = readPart(raw, ctx)
  if (whole) return [whole]
  // "99 mining and 80 slayer, rag and bone man": a part that is not understood whole may be two parts joined by "and"
  if (/\sand\s/.test(raw)) {
    const parts = raw.split(/\s+and\s+/).map((p) => readPart(p, ctx))
    if (parts.length > 1 && parts.every(Boolean)) return parts
  }
  return null
}

/**
 * Reads a line as one or more commands. ctx: { levels: { Skill: level } | null, locked: Set of skills this account never trains }.
 * Returns null when it is not one (an ordinary search). Otherwise
 *   { goals: [{ skill, level | xp, method?, via? }], base, quests: [slug], items: [id], money: gp, afford: itemId, budget: { days | playHours },
 *     hours: hours a day, deadline: { days | playHours }, account: { members, iron, ironKind, build }, derived: [{ kind, target, from, reached }],
 *     phrases: [words for "reading this as"], problem: "what is wrong" }
 * A line with one clear problem ("combat 130", or two methods that fit) comes back as { problem } alone, so it can be explained.
 */
export function parseCommand(text, ctx = {}) {
  const line = String(text || '').trim()
  if (!line) return null
  const segments = line.toLowerCase().split(SPLIT).filter((s) => s.trim())
  const here = { levels: ctx.levels || null, skip: ctx.locked instanceof Set ? ctx.locked : new Set(ctx.locked || []), prefix: segments.length > 1 }
  const parts = []
  for (const seg of segments) {
    const read = readSegment(seg, here)
    if (!read) return null
    for (const p of read) {
      if (p.problem) return { problem: p.problem, ...(p.choices ? { choices: p.choices } : {}), goals: [], quests: [], items: [], phrases: [] }
      parts.push(p)
    }
  }
  if (!parts.length) return null
  // One name on its own is an ordinary search: its own row already has the button.
  if (parts.length === 1 && parts[0].single && !parts[0].hours && !parts[0].deadline && !parts[0].account) return null

  const out = { goals: [], base: null, quests: [], items: [], money: null, afford: null, budget: null, hours: null, deadline: null, account: null, derived: [], phrases: [], problem: '' }
  const byGoal = new Map()
  for (const p of parts) {
    for (const g of p.goals) {
      const before = byGoal.get(g.skill)
      // The same skill twice: the higher goal, and the way to train it from whichever named one
      const later = !before || (g.xp ?? xpAtLevel(g.level ?? 1)) >= (before.xp ?? xpAtLevel(before.level ?? 1)) ? g : before
      byGoal.set(g.skill, { ...later, ...(g.method || before?.method ? { method: g.method || before?.method, via: g.via || before?.via, minLevel: g.minLevel ?? before?.minLevel } : {}) })
    }
    if (p.base) out.base = Math.max(out.base || 0, p.base)
    for (const q of p.quests) if (!out.quests.includes(q)) out.quests.push(q)
    for (const i of p.items) if (!out.items.includes(i)) out.items.push(i)
    if (p.money) out.money = p.money
    if (p.afford) out.afford = p.afford
    if (p.budget) out.budget = p.budget
    if (p.hours != null) out.hours = p.hours
    if (p.deadline) out.deadline = p.deadline
    if (p.account) out.account = { ...(out.account || {}), ...p.account }
    if (p.derived) out.derived.push(p.derived)
    out.phrases.push(...p.phrases)
  }
  out.goals = [...byGoal.values()]
  // A time or two on its own asks for nothing.
  const asks = out.goals.length || out.base || out.quests.length || out.items.length || out.money || out.afford || out.budget || out.hours != null || out.account || out.derived.length
  return asks ? out : null
}

/** True when a command has something to plan: skills, quests or a level for every skill. */
export const commandPlans = (c) => !!c && (c.goals.length > 0 || c.quests.length > 0 || !!c.base)
