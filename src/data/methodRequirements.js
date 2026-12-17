// Turns each training method's plain-text requirements ("Monkey Madness II (partial), 75 Attack") into structured items
// the planner can check, show and let the player confirm.
//
// kind:
//   skill      a level in a skill, checked against the player's tracked levels
//   quest      a quest (optionally partial progress), confirmed by the player
//   diary      an achievement diary, confirmed by the player
//   equipment  gear, items or supplies, confirmed by the player
//   unlock     an area, spellbook, guild, technique or other unlock, confirmed by the player
//   note       a recommendation or detail that is shown but not confirmable
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { QUEST_LIST } from '@/data/questList'
import { REQUIREMENT_QUESTS } from '@/data/requirementQuests'
import { UNLOCK_INFO } from '@/data/unlockInfo'
import { questId } from '@/utils/questSlug'

// Every quest we know (data/questList.js), so a quest named in a method's requirement text is a quest and not an "unlock".
const QUEST_NAMES = QUEST_LIST.map((q) => q.name)
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ']/g, ' ').replace(/\s+/g, ' ').trim()
const QUEST_LOOKUP = new Map(QUEST_NAMES.map((n) => [norm(n), n]))

const SKILL_RE = SKILL_NAMES.join('|')
const LEVEL_FIRST = new RegExp(`^(\\d{1,3}) (${SKILL_RE})\\b`, 'i')
const SKILL_FIRST = new RegExp(`^(${SKILL_RE}) (?:level )?(\\d{1,3})\\b`, 'i')
const EQUIPMENT_RE = /\b(mace|hammer|blowpipe|bow|halberd|sceptre|robes?|pendant|gauntlets|gloves|rod|fire cape|ring|shards?|bones|tar|herb|ingredients|pouch(es)?|catalyst|hull|greegree|hat|cape|weapon|coins|bolts?|rune|protection)\b/i
const UNLOCK_RE = /(access|guild|spellbook|ancient magicks|tick manipulation|player-owned house|gilded altar|superior garden|demon butler|altar|patch|library|slayer master|protect from|spell\b|teleport|zeah|karamja|varlamore|desert|favour|kitchen)/i

// Places that nothing gates (the wiki lists no level, quest or item to get there). They are shown as a note, never asked about. A Slayer master is one:
// Turael takes anyone, and the others open up as combat and quests go.
const FREE_ACCESS = new Set(['zeah access', 'piscarilius access', 'port piscarilius access', 'desert access', 'wilderness access', 'kourend library access', 'herb patch access', 'slayer master access'])
// Places that only want a level, which the hiscores already tell us. They are checked as a plain skill level, never asked about.
const LEVEL_ACCESS = {
  'mining guild access': ['Mining', 60],
  'woodcutting guild access': ['Woodcutting', 60],
  'fishing guild access': ['Fishing', 68],
  'fishing guild': ['Fishing', 68],
  'hunter guild access': ['Hunter', 46],
  "falconer's guild": ['Hunter', 43],
  'tithe farm access': ['Farming', 34],
  'volcanic mine access': ['Mining', 50],
  'soul altar access': ['Runecraft', 90],
}

const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const slug = (s) => norm(s).replace(/ /g, '-')

function skillName(raw) {
  return SKILL_NAMES.find((n) => n.toLowerCase() === String(raw).toLowerCase())
}

function parseTokenBase(raw) {
  let t = raw.trim().replace(/\.$/, '')
  if (!t) return null

  if (/recommended|\bvisit$|\bcoins entry$/i.test(t)) return { id: `note:${slug(t)}`, kind: 'note', label: titleCase(t) }

  let m = t.match(LEVEL_FIRST)
  if (m) return { id: `skill:${skillName(m[2]).toLowerCase()}:${m[1]}`, kind: 'skill', skill: skillName(m[2]), level: Number(m[1]), label: `${m[1]} ${skillName(m[2])}` }
  m = t.match(SKILL_FIRST)
  if (m) return { id: `skill:${skillName(m[1]).toLowerCase()}:${m[2]}`, kind: 'skill', skill: skillName(m[1]), level: Number(m[2]), label: `${m[2]} ${skillName(m[1])}` }

  const plain = norm(t)
  if (FREE_ACCESS.has(plain)) return { id: `unlock:${slug(t)}`, kind: 'note', free: true, label: titleCase(t) }
  const lv = LEVEL_ACCESS[plain]
  if (lv) return { id: `skill:${lv[0].toLowerCase()}:${lv[1]}`, kind: 'skill', skill: lv[0], level: lv[1], label: `${lv[1]} ${lv[0]}` }

  // Partial progress on a quest: "Monkey Madness II (partial)", "partial Eagles' Peak", "Regicide partial", "Started Perilous Moons".
  let partial = false
  let core = t
  if (/\(partial\)/i.test(core)) { partial = true; core = core.replace(/\s*\(partial\)/i, '') }
  if (/^(partial|started) /i.test(core)) { partial = true; core = core.replace(/^(partial|started) /i, '') }
  if (/ partial$/i.test(core)) { partial = true; core = core.replace(/ partial$/i, '') }
  core = core.replace(/\s*\([^)]*\)\s*$/, '').replace(/ (mini)?quest$/i, '').replace(/ for (easiest|best) (access|rates)$/i, '').replace(/ \(gives your first level\)$/i, '').trim()

  const questName = QUEST_LOOKUP.get(norm(core))
  if (questName) {
    return { id: `quest:${slug(questName)}${partial ? ':partial' : ''}`, kind: 'quest', label: partial ? `${questName} (partial)` : questName, partial }
  }
  if (/^(NMZ quests|Quest requirements for NMZ access)$/i.test(core)) {
    return { id: 'quest:nmz-quests', kind: 'quest', label: 'Nightmare Zone quests', partial: false }
  }
  if (/\bdiary\b|achievement diary/i.test(core)) return { id: `diary:${slug(core)}`, kind: 'diary', label: titleCase(core) }
  // Words like "Hosidius kitchen" or "Elite" lean to unlock; gear words to equipment. Access wins over a gear word in "Fishing Guild".
  if (UNLOCK_RE.test(core) && !/\b(pendant|rod|hat|ring|cape|robes?)\b/i.test(core)) return { id: `unlock:${slug(core)}`, kind: 'unlock', label: titleCase(core) }
  if (EQUIPMENT_RE.test(core)) return { id: `equipment:${slug(core)}`, kind: 'equipment', label: titleCase(core) }
  if (UNLOCK_RE.test(core)) return { id: `unlock:${slug(core)}`, kind: 'unlock', label: titleCase(core) }
  return { id: `unlock:${slug(core)}`, kind: 'unlock', label: titleCase(core) }
}

/** One token as a requirement. An item or unlock that a quest opens carries `quests` (and `covers`: the quests alone give the unlock). */
function parseToken(raw) {
  const base = parseTokenBase(raw)
  // What getting it takes, in words, with the wiki page it came from (data/unlockInfo.js).
  const req = base && UNLOCK_INFO[base.id] ? { ...base, how: UNLOCK_INFO[base.id].how, url: UNLOCK_INFO[base.id].url } : base
  const known = req && REQUIREMENT_QUESTS[req.id]
  if (!known) return req
  return { ...req, covers: known.covers, quests: known.quests.map((x) => ({ id: `${questId(x.name)}${x.partial ? ':partial' : ''}`, kind: 'quest', label: x.name, partial: x.partial })) }
}

/** Structured requirements from a method's text. A skill level in the method's own skill that its minimum level already covers is dropped. */
export function parseRequirementText(text, ownSkill = '', minLevel = 0) {
  if (!text) return []
  const out = []
  const seen = new Set()
  for (const part of String(text).split(/,|\band\b/)) {
    const req = parseToken(part)
    if (!req || seen.has(req.id)) continue
    if (req.kind === 'skill' && req.skill === ownSkill && req.level <= minLevel) continue
    seen.add(req.id)
    out.push(req)
  }
  return out
}

const cache = new Map()
/** Requirements for a catalog method (cached). */
export function requirementsFor(method) {
  if (!method) return []
  if (cache.has(method.id)) return cache.get(method.id)
  const reqs = parseRequirementText(method.requirements, method.skill, method.minLevel)
  cache.set(method.id, reqs)
  return reqs
}
