// Quest pages: /quests/dragon-slayer-ii (one quest: what it needs, the quests to do first, what it gives and is worth in training time, what it
// opens), /quests/xp (the skills a quest can train), /quests/xp/mining (every quest that gives Mining XP, best first) and /quests/all (every
// quest by difficulty). Everything comes from the quest data the planner already uses (data/quests.js, from the OSRS Wiki) and the planner's
// own training methods, so these pages cannot drift from what the planner says. The build also runs this module (see vite.config.js) to give
// the server crawler-readable HTML for every page. Prices are not loaded at build time, so only XP, levels and time are written.
import { ALL_QUESTS, getQuest, questChain } from '@/data/quests'
import { questSlug } from '@/utils/questSlug'
import { QUESTS_PATH, pageQuests, questUrlSlug, hasQuestPage, questPagePath, questForSegment } from '@/data/questPaths'
import { TRAINING_METHODS, methodsForSkill } from '@/data/trainingMethods'
import { requirementsFor } from '@/data/methodRequirements'
import { hasMethodPage, methodPath, skillSlug } from '@/data/methodPages'
import { pickMethods } from '@/utils/trainingGuide'
import { hoursForXp } from '@/utils/methodRates'
import { formatNum, formatHours } from '@/utils/planner'
import { xpAtLevel, levelAtXp } from '@/utils/xpLevels'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { QUEST_DETAILS } from '@/data/questDetails.generated'

export { QUESTS_PATH, questUrlSlug, hasQuestPage, questPagePath, questForSegment }
/** When the quest facts were last read from the OSRS Wiki (see data/questData.generated.js). */
export const QUESTS_CHECKED = '25 November 2026'
/** Levels the "what is the XP worth" table starts from. */
export const WORTH_LEVELS = [30, 60, 80]
export const DIFFICULTIES = ['Novice', 'Intermediate', 'Experienced', 'Master', 'Grandmaster', 'Special']

const skillOrder = (skill) => SKILL_NAMES.indexOf(skill)
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const list = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
const lower = (s) => String(s || '').toLowerCase()
const clip = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, '')}…`)
const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a')
/** The first `n` of a list, with "and more" when there are others: "75 Magic, 70 Smithing, 68 Mining and more". */
const firstOf = (items, n) => (items.length > n ? `${items.slice(0, n).join(', ')} and more` : list(items))
/** A lamp's XP as the Wiki words it ("25,000 four times") -> "25,000 XP four times". */
const lampXp = (xp) => String(xp).replace(/^([\d,]+)\s*(.*)$/, (m, n, rest) => `${n} XP${rest ? ` ${rest}` : ''}`)
const levelsText = (reqs) => reqs.map((r) => `${r.level} ${r.skill}`)
const ref = (q) => ({ name: q.name, path: hasQuestPage(q) ? questPagePath(q) : '', minutes: q.minutes })

/** The highest level each skill is asked for across a list of quests, highest first. */
function highestLevels(quests) {
  const top = {}
  for (const q of quests) for (const [skill, level] of Object.entries(q.reqs)) top[skill] = Math.max(top[skill] || 0, level)
  return Object.entries(top)
    .map(([skill, level]) => ({ skill, level }))
    .sort((a, b) => b.level - a.level || skillOrder(a.skill) - skillOrder(b.skill))
}

/** What the XP of a quest is worth in training time: at each level, the hours the fastest method open at that level takes to earn the same XP. */
function worthRows(q, needs) {
  return Object.entries(q.rewards)
    .sort((a, b) => b[1] - a[1])
    .map(([skill, xp]) => {
      const need = needs.find((n) => n.skill === skill)?.level || 1
      const cells = WORTH_LEVELS.map((level) => {
        if (level < need || level >= 99) return null
        const best = pickMethods(methodsForSkill(skill), { level })[0]
        if (!best) return null
        const from = xpAtLevel(level)
        const to = Math.min(from + xp, xpAtLevel(99))
        const hours = hoursForXp(best.method, from, to)
        if (hours == null) return null
        return { level, hours, hoursText: formatHours(hours), toLevel: Math.min(levelAtXp(to), 99), method: best.method.name, capped: from + xp > xpAtLevel(99) }
      })
      return { skill, xp, cells }
    })
}

/** What finishing the quest opens: the quests that name it first and the training methods that ask for it (or for an unlock it gives). */
function opens(q) {
  const id = `quest:${questSlug(q.name)}`
  const base = (x) => String(x).replace(/:partial$/, '')
  const quests = ALL_QUESTS.filter((o) => o.requires.includes(q.id)).map(ref)
  const methods = []
  for (const m of TRAINING_METHODS) {
    if (!hasMethodPage(m)) continue
    for (const r of requirementsFor(m)) {
      const direct = base(r.id) === id
      const via = !direct && (r.quests || []).some((x) => base(x.id) === id)
      if (!direct && !via) continue
      methods.push({ name: m.name, skill: m.skill, path: methodPath(m), level: m.minLevel, via: via ? r.label : '' })
      break
    }
  }
  const seen = new Set()
  for (let i = methods.length - 1; i >= 0; i--) if (seen.has(methods[i].path)) methods.splice(i, 1); else seen.add(methods[i].path)
  methods.sort((a, b) => skillOrder(a.skill) - skillOrder(b.skill) || a.level - b.level)
  return { quests, methods, things: [...new Set(methods.map((m) => m.via).filter(Boolean))] }
}

const timeText = (minutes) => formatHours(minutes / 60)
const xpWords = (rewards) => Object.entries(rewards).sort((a, b) => b[1] - a[1]).map(([skill, xp]) => `${formatNum(xp)} ${skill} XP`)

/** How people type a numbered quest: "Rag and Bone Man III" is searched as "rag and bone man 3". '' when the name has no Roman numeral at its end. */
const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 }
export function digitName(name) {
  const m = /^(.+)\s(I|II|III|IV|V|VI|VII|VIII|IX|X)$/.exec(name || '')
  return m ? `${m[1]} ${ROMAN[m[2]]}` : ''
}

// The answer first, since that is what a search for a quest asks: how long it takes, then what it needs and gives.
function describe(q, own, before, chainMinutes, rewards) {
  const kind = [lower(q.difficulty), lower(q.length)].filter(Boolean).join(', ')
  const alias = digitName(q.name)
  const head = `${q.name}${alias ? ` (${alias})` : ''} OSRS quest${kind ? `, ${kind}` : ''}:`
  const time = before.length ? ` about ${timeText(chainMinutes)} with ${plural(before.length, 'quest')} first.` : ` about ${timeText(q.minutes)} on a first run.`
  const needs = own.length ? ` Needs ${firstOf(levelsText(own), 2)}.` : ' Needs no skill levels.'
  const gives = xpWords(rewards)
  const give = gives.length ? ` Gives ${firstOf(gives, 1)}.` : ''
  return clip(`${head}${time}${needs}${give}`, 158)
}

function faqFor(q, page) {
  const out = []
  const needs = []
  if (page.own.length) needs.push(`${list(levelsText(page.own))}`)
  if (q.qpReq) needs.push(`${q.qpReq} quest points`)
  if (page.before.length) needs.push(`these quests finished first: ${page.before.slice(0, 12).map((b) => b.name).join(', ')}${page.before.length > 12 ? ` and ${page.before.length - 12} more` : ''}`)
  out.push({
    q: `What are the requirements for ${q.name}?`,
    a: needs.length ? `${q.name} needs ${list(needs)}.${page.chain.levels.length > page.own.length ? ` Counting the quests before it, the highest levels you need are ${list(levelsText(page.chain.levels.slice(0, 6)))}.` : ''}` : `${q.name} has no skill, quest point or quest requirements listed on the OSRS Wiki.`,
  })
  out.push({
    q: `How long does ${q.name} take?`,
    a: `About ${timeText(q.minutes)} on a first run${q.length ? ` (the Wiki calls it ${lower(q.length)})` : ''}.${page.before.length ? ` With the ${plural(page.before.length, 'quest')} it needs first, the whole chain is about ${timeText(page.chain.minutes)}.` : ''}`,
  })
  const gives = xpWords(q.rewards)
  const items = topLines(page.items)
  if (items.length) out.push({ q: `What items do you need for ${q.name}?`, a: `Bring ${list(items.slice(0, 12))}${items.length > 12 ? ` and ${items.length - 12} more` : ''}.${page.other.length ? ` Also: ${page.other.join('; ')}.` : ''}` })
  if (gives.length || q.lamps.length || q.qp) {
    out.push({
      q: `What does ${q.name} give?`,
      a: `${list([...gives, ...(q.lamps.length ? [`${list(q.lamps.map((l) => `${lampXp(l.xp)}${l.skills ? ` (${lower(l.skills)})` : ''}`))} from lamps`] : []), ...(q.qp ? [plural(q.qp, 'quest point')] : [])])}.`,
    })
  }
  if (page.opens.quests.length || page.opens.methods.length) {
    const bits = []
    if (page.opens.quests.length) bits.push(`the quests ${list(page.opens.quests.slice(0, 6).map((o) => o.name))}`)
    if (page.opens.methods.length) bits.push(`training methods such as ${list(page.opens.methods.slice(0, 3).map((m) => m.name))}`)
    out.push({ q: `What does ${q.name} unlock?`, a: `It opens ${list(bits)}.` })
  }
  return out
}

/** The Wiki's own words for a quest (description, items to bring, recommendations, enemies, other requirements), or an empty object. */
const detailsFor = (q) => QUEST_DETAILS[questSlug(q.name)] || {}
/** The top-level lines of a list, for a sentence: "Egg, Bucket of milk and Pot of flour". */
const topLines = (lines = []) => lines.filter((l) => l.d <= 1).map((l) => l.t.replace(/[.\s]+$/, ''))

/** One quest's page: everything the page and the crawler-readable copy say. */
export function questPage(q) {
  const own = Object.entries(q.reqs).map(([skill, level]) => ({ skill, level })).sort((a, b) => b.level - a.level || skillOrder(a.skill) - skillOrder(b.skill))
  const chain = questChain(q.id).map(getQuest).filter(Boolean)
  const before = chain.filter((c) => c.id !== q.id)
  const chainMinutes = chain.reduce((sum, c) => sum + (c.minutes || 0), 0)
  const levels = highestLevels(chain)
  const qpNeeded = chain.reduce((m, c) => Math.max(m, c.qpReq || 0), 0)
  const kind = q.miniquest ? 'miniquest' : 'quest'
  const rewards = xpWords(q.rewards)
  const lead = [
    `${q.name} is ${q.difficulty ? `${article(q.difficulty)} ${lower(q.difficulty)} ` : 'a '}${q.members ? 'members' : 'free-to-play'} ${kind}${q.length ? ` the OSRS Wiki calls ${lower(q.length)}` : ''}; allow about ${timeText(q.minutes)} for a first run.`,
    own.length ? `It asks for ${firstOf(levelsText(own), 4)}${before.length ? `, and ${plural(before.length, 'quest')} must be finished first` : ''}.` : before.length ? `${plural(before.length, 'quest')} must be finished first, and no skill levels are asked for.` : 'It asks for no skill levels and no other quests.',
    rewards.length ? `It gives ${firstOf(rewards, 4)}${q.qp ? ` and ${plural(q.qp, 'quest point')}` : ''}.` : q.qp ? `It gives ${plural(q.qp, 'quest point')} and opens what comes after it.` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const page = {
    id: q.id,
    slug: questUrlSlug(q),
    path: questPagePath(q),
    name: q.name,
    kind,
    members: q.members,
    difficulty: q.difficulty || '',
    length: q.length || '',
    minutes: q.minutes,
    timeText: timeText(q.minutes),
    qp: q.qp,
    qpReq: q.qpReq || 0,
    combat: q.combat,
    combatGuess: q.combatGuess,
    // A note about the XP (which skills you choose) belongs with the rewards; any other note is about getting started.
    note: /\bXP\b/.test(q.note || '') ? '' : q.note || '',
    rewardNote: /\bXP\b/.test(q.note || '') ? q.note : '',
    wiki: q.url || '',
    start: detailsFor(q).start || '',
    story: detailsFor(q).description || [],
    items: detailsFor(q).items || [],
    recommended: detailsFor(q).recommended || [],
    kills: detailsFor(q).kills || [],
    other: detailsFor(q).other || [],
    own,
    before: before.map(ref),
    chain: { count: chain.length, minutes: chainMinutes, timeText: timeText(chainMinutes), levels, qp: qpNeeded },
    rewards: Object.entries(q.rewards).sort((a, b) => b[1] - a[1]).map(([skill, xp]) => ({ skill, xp, text: `${formatNum(xp)} ${skill} XP` })),
    lamps: q.lamps.map((l) => ({ text: lampXp(l.xp), skills: l.skills || '' })),
    worth: worthRows(q, levels),
    opens: opens(q),
    lead,
    title: `OSRS ${q.name}: Requirements, Rewards & Time | TickGains`,
    h1: `${q.name}: requirements, rewards and time`,
  }
  // A numbered quest leads with the number, which is how it is searched ("rag and bone man 3"), and keeps the Roman numeral beside it.
  const alias = digitName(q.name)
  if (alias) {
    const full = `OSRS ${alias} (${q.name.split(' ').pop()}): Requirements, Rewards & Time | TickGains`
    page.title = full.length <= 68 ? full : `OSRS ${alias} (${q.name.split(' ').pop()}) Quest Guide | TickGains`
  }
  if (page.title.length > 68) page.title = `OSRS ${q.name} Quest Guide | TickGains`
  page.description = describe(q, own, page.before, chainMinutes, q.rewards)
  page.related = relatedFor(q)
  page.faq = faqFor(q, page)
  return page
}

/** Other quests that give XP in this quest's biggest skill. */
function relatedFor(q) {
  const top = Object.entries(q.rewards).sort((a, b) => b[1] - a[1])[0]
  if (!top) return { skill: '', path: '', quests: [] }
  const [skill] = top
  const quests = ALL_QUESTS.filter((o) => o.id !== q.id && o.rewards[skill] && hasQuestPage(o))
    .sort((a, b) => b.rewards[skill] - a.rewards[skill])
    .slice(0, 5)
    .map((o) => ({ ...ref(o), xp: o.rewards[skill] }))
  return { skill, path: `${QUESTS_PATH}/xp/${skillSlug(skill)}`, quests }
}

let cache = null
/** One page object per quest. */
export function allQuestPages() {
  if (!cache) cache = pageQuests().map(questPage)
  return cache
}

const row = (q, skill) => {
  const chainMinutes = questChain(q.id).reduce((sum, id) => sum + (getQuest(id)?.minutes || 0), 0)
  const xp = skill ? q.rewards[skill] || 0 : Object.values(q.rewards).reduce((a, b) => a + b, 0)
  return {
    name: q.name,
    path: questPagePath(q),
    difficulty: q.difficulty || '',
    length: q.length || '',
    members: q.members,
    minutes: q.minutes,
    timeText: timeText(q.minutes),
    qp: q.qp,
    xp,
    xpText: xp ? `${formatNum(xp)} XP` : '',
    // Time and XP an hour counted with every quest it needs first, so a quest at the end of a long chain is not made to look quick.
    chainMinutes,
    chainTimeText: timeText(chainMinutes),
    perHour: xp && chainMinutes ? Math.round((xp / chainMinutes) * 60) : 0,
    needs: levelsText(Object.entries(q.reqs).map(([s, level]) => ({ skill: s, level })).sort((a, b) => b.level - a.level).slice(0, 3)).join(', '),
    firsts: q.requires.length,
    gives: xpWords(q.rewards).slice(0, 3).join(', '),
    // What a search on the quest list looks at: the name, and every skill it asks for or pays XP in.
    search: [q.name, ...Object.keys(q.rewards), ...Object.keys(q.reqs), q.members ? '' : 'free to play'].join(' ').toLowerCase(),
  }
}

const skillsWithXp = () => SKILL_NAMES.filter((skill) => pageQuests().some((q) => q.rewards[skill]))

/** One hub per skill a quest gives set XP in: /quests/xp/mining. */
export function questSkillHubs() {
  return skillsWithXp().map((skill) => {
    const quests = pageQuests().filter((q) => q.rewards[skill]).sort((a, b) => b.rewards[skill] - a.rewards[skill] || a.name.localeCompare(b.name))
    const rows = quests.map((q) => row(q, skill))
    const total = rows.reduce((sum, r) => sum + r.xp, 0)
    const quickest = [...rows].filter((r) => r.chainMinutes <= 240).sort((a, b) => b.perHour - a.perHour)[0]
    const path = `${QUESTS_PATH}/xp/${skillSlug(skill)}`
    const description = clip(`${plural(rows.length, 'OSRS quest')} give set ${skill} XP, from ${rows[rows.length - 1].xpText} to ${rows[0].xpText} (${rows[0].name}). Requirements, time and the best XP for the time.`, 158)
    return {
      skill,
      slug: skillSlug(skill),
      path,
      title: `OSRS Quests That Give ${skill} XP | TickGains`,
      h1: `OSRS quests that give ${skill} XP`,
      description,
      lead: `${plural(rows.length, 'quest')} give set ${skill} XP, ${formatNum(total)} XP in all, the same XP as going from level 1 to level ${Math.min(levelAtXp(total), 99)}. The biggest is ${rows[0].name} with ${rows[0].xpText}${quickest ? `; for the time it takes, counting the quests it needs first, ${quickest.name} is quickest at about ${formatNum(quickest.perHour)} XP an hour` : ''}. Times are for a first run.`,
      total,
      rows,
    }
  })
}

/** /quests/xp: the skills a quest can train, and the quests that hand out XP lamps. */
export function questXpIndex() {
  const hubs = questSkillHubs()
  const lamps = pageQuests()
    .filter((q) => q.lamps.length)
    .map((q) => ({ name: q.name, path: questPagePath(q), minutes: q.minutes, timeText: timeText(q.minutes), lamps: q.lamps.map((l) => `${lampXp(l.xp)}${l.skills ? ` (${l.skills})` : ''}`).join(' · ') }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return {
    path: `${QUESTS_PATH}/xp`,
    title: 'OSRS Quest XP Rewards by Skill | TickGains',
    h1: 'OSRS quest XP rewards by skill',
    description: `Which OSRS quests give set XP in each of ${hubs.length} skills, the biggest rewards first, with the time each takes and what it needs, and the quests that hand out XP lamps.`,
    lead: `Quests are some of the quickest XP in the game for skills that are slow to train. Pick a skill to see every quest that pays XP in it, best first, with what each needs and how long it takes. ${plural(lamps.length, 'quest')} also give lamps that let you choose the skill.`,
    skills: hubs.map((h) => ({ skill: h.skill, path: h.path, count: h.rows.length, total: h.total, top: h.rows[0].name, topPath: h.rows[0].path, topXp: h.rows[0].xpText })),
    lamps,
  }
}

/** /quests/all: every quest and miniquest, by difficulty. */
export function questListPage() {
  const quests = pageQuests()
  const groups = [...DIFFICULTIES, ''].map((d) => ({ difficulty: d || 'Not rated', rows: quests.filter((q) => (q.difficulty || '') === d && !q.miniquest).map((q) => row(q)) }))
  groups.push({ difficulty: 'Miniquests', rows: quests.filter((q) => q.miniquest).map((q) => row(q)) })
  const kept = groups.filter((g) => g.rows.length)
  for (const g of kept) g.rows.sort((a, b) => a.name.localeCompare(b.name))
  const full = quests.filter((q) => !q.miniquest).length
  return {
    path: `${QUESTS_PATH}/all`,
    title: 'OSRS Quest List: Requirements, Length & Rewards | TickGains',
    h1: 'OSRS quest list',
    description: `All ${full} OSRS quests and ${quests.length - full} miniquests by difficulty, with length, quest points, XP rewards and requirements for each. Free-to-play and members.`,
    lead: `Every quest and miniquest with the OSRS Wiki's difficulty and length, the quest points it gives and the set XP it pays. Open one to see everything it needs, the quests to do first, and what its XP is worth in training time. Times are for a first run.`,
    groups: kept,
  }
}

/** Everything the server needs to send crawler-readable HTML for the quest pages. */
export function allQuestContent() {
  return { pages: allQuestPages(), hubs: questSkillHubs(), index: questXpIndex(), list: questListPage(), checked: QUESTS_CHECKED }
}
