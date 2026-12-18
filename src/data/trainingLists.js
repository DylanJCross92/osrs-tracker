// The AFK training pages (/afk, /afk/woodcutting) and the skilling money makers page (/money-making): lists across the training methods
// that each answer one search. Every figure comes from the planner's own method catalog, so these cannot drift from the method pages.
// The build also runs this module (see vite.config.js) to give the server crawler-readable HTML for every page.
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { hasMethodPage, methodPath, skillSlug } from '@/data/methodPages'
import { rateLabel, shortRate } from '@/utils/methodRates'
import { gpLabel } from '@/utils/trainingGuide'

export const AFK_PATH = '/afk'
export const MONEY_PATH = '/money-making'

// Attack, Strength and Defence are trained the same way, so they are one topic and each method is listed once. Hitpoints comes along with them.
const MELEE = ['Attack', 'Strength', 'Defence']

/** The AFK topics with a page of their own: those with more than one AFK method, so no page is a single line. */
export const AFK_TOPICS = [
  { slug: 'melee', name: 'Melee', skills: MELEE, intro: 'Melee is the easiest thing to train while doing something else: your character keeps fighting back by itself. Crabs are the usual start, because they have plenty of Hitpoints and hit very softly. Attack, Strength and Defence train the same way, so pick the one you want with your combat style. Hitpoints XP comes with all three.' },
  { slug: 'ranged', name: 'Ranged', skills: ['Ranged'], intro: 'Ranged can be left running against soft targets that keep coming to you. Your ammunition is the main cost, so check the gp column before you settle in.' },
  { slug: 'magic', name: 'Magic', skills: ['Magic'], intro: 'AFK Magic is either splashing, where you cast at something you cannot hit, or a Lunar spell that works through your inventory on one cast.' },
  { slug: 'woodcutting', name: 'Woodcutting', skills: ['Woodcutting'], intro: 'Woodcutting is one of the classic AFK skills: one click keeps you chopping until the tree falls or your inventory is full. Better trees stand longer, so they need fewer clicks.' },
  { slug: 'fishing', name: 'Fishing', skills: ['Fishing'], intro: 'With Fishing, one click on a spot keeps you working until it moves or your inventory is full, which makes it easy to leave on a second screen.' },
  { slug: 'mining', name: 'Mining', skills: ['Mining'], intro: 'Most rocks run out quickly, so AFK Mining means the few things that keep giving from one click, such as crashed stars and amethyst.' },
]

const skillOrder = [...new Set(TRAINING_METHODS.map((m) => m.skill))]
const levelsText = (m) => (m.maxLevel == null ? `${m.minLevel}+` : `${m.minLevel} to ${m.maxLevel}`)
const rowOf = (m, skill) => ({
  key: `${m.skill}-${m.id}`,
  name: m.name,
  path: methodPath(m),
  skill,
  levels: levelsText(m),
  minLevel: m.minLevel,
  maxLevel: m.maxLevel,
  rateText: rateLabel(m),
  xp: m.xpPerHour,
  gp: m.gpPerHour ?? null,
  gpText: gpLabel(m.gpPerHour),
  intensity: m.intensity,
  needs: m.requirements || '',
})

/** The methods of these skills that pass `keep`, each listed once (Attack, Strength and Defence share theirs, shown as Melee). */
function rowsFor(skills, keep) {
  const seen = new Set()
  const out = []
  for (const skill of skills) {
    for (const m of TRAINING_METHODS.filter((x) => x.skill === skill && hasMethodPage(x) && keep(x))) {
      const melee = MELEE.includes(skill)
      // Each melee skill has its own id for the same method, so those are matched by name.
      const key = melee ? `melee-${m.name}` : `${skill}-${m.id}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(rowOf(m, melee ? 'Melee' : skill))
    }
  }
  return out
}
const byLevel = (rows) => rows.slice().sort((a, b) => a.minLevel - b.minLevel || b.xp - a.xp)
const afk = (m) => m.intensity === 'AFK'
// Hitpoints is left out: it is the XP that comes with fighting, already listed under Melee.
const afkSkills = () => skillOrder.filter((s) => s !== 'Hitpoints' && TRAINING_METHODS.some((m) => m.skill === s && afk(m) && hasMethodPage(m)))

// --- sentences worked out from the rows ---
const needs = (r) => (r.needs ? `, and needs ${r.needs}` : '')
const top = (rows, value) => rows.slice().sort((a, b) => value(b) - value(a))
const fastest = (rows) => top(rows, (r) => r.xp)[0]
const earners = (rows) => top(rows.filter((r) => r.gp > 0), (r) => r.gp)
const listed = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
const earnText = (r) => `${r.name} (${r.skill} ${r.levels}, ${r.gpText})`
const from = (r) => (r.levels.includes('+') ? `from level ${r.minLevel}` : `at levels ${r.levels}`)
// A method whose rate rises with level says how far it goes; one rate is stated as it is.
const ranged = (r) => r.rateText.includes('-')
const upTo = (r) => (ranged(r) ? `up to ${r.rateText.split('-')[1]}` : `about ${shortRate(r.xp)}`)
const paying = (money) => (money.length === 1 ? `Yes: ${earnText(money[0])} is the one that pays.` : `Yes. The most profitable are ${listed(money.slice(0, 3).map(earnText))}.`)

function topicList(topic) {
  const rows = byLevel(rowsFor(topic.skills, afk))
  const low = byLevel(rowsFor(topic.skills, (m) => m.intensity === 'Low'))
  const best = fastest(rows)
  const money = earners(rows)
  const first = rows[0]
  const cheapest = top(rows.filter((r) => r.gp != null), (r) => r.gp)[0]
  return {
    path: `${AFK_PATH}/${topic.slug}`,
    slug: topic.slug,
    kind: 'topic',
    // Whose method pages link here.
    skillSlugs: [...topic.skills, ...(topic.slug === 'melee' ? ['Hitpoints'] : [])].map(skillSlug),
    label: `AFK ${topic.name}`,
    title: `OSRS AFK ${topic.name} Guide: XP/hr & GP | TickGains`,
    h1: `OSRS AFK ${topic.name} Training`,
    description: `Every AFK ${topic.name} method in OSRS with XP per hour, GP per hour, levels and requirements. The fastest is ${best.name}, ${upTo(best)} XP an hour.`,
    intro: topic.intro,
    rows,
    low,
    faq: [
      { q: `What is the fastest AFK ${topic.name} training in OSRS?`, a: `Of the methods listed here, ${best.name}: ${upTo(best)} XP an hour ${from(best)}${needs(best)}.` },
      {
        q: `Can you make money with AFK ${topic.name}?`,
        a: money.length ? paying(money) : `Not with the methods listed here. The cheapest is ${cheapest.name} (${cheapest.gpText.toLowerCase() === 'break-even' ? 'about break-even' : cheapest.gpText}).`,
      },
      { q: `What can I AFK for ${topic.name} at a low level?`, a: `${first.name}, ${from(first)}, at ${ranged(first) ? `${first.rateText} XP an hour, rising with your level` : `about ${shortRate(first.xp)} XP an hour`}${needs(first)}.` },
    ],
  }
}

function afkHub() {
  const skills = afkSkills()
  const rows = rowsFor(skills, afk)
  const best = top(rows, (r) => r.xp).slice(0, 3)
  const money = earners(rows).slice(0, 3)
  const named = [...new Set(rows.map((r) => r.skill))]
  return {
    path: AFK_PATH,
    slug: '',
    kind: 'afk',
    label: 'AFK training',
    title: 'OSRS AFK Training Guide: XP/hr & GP by Skill | TickGains',
    h1: 'OSRS AFK Training Guide',
    description: `${rows.length} AFK training methods in OSRS with XP per hour, GP per hour, levels and requirements. Sort by XP or gp to find what to leave running.`,
    intro: 'AFK training is anything you can leave running and only click now and then: handy at work, while watching something or on a phone. It is usually slower than training with your full attention. Sort the table by XP an hour or gp an hour, or pick one skill.',
    rows,
    low: [],
    faq: [
      { q: 'Which AFK training gives the most XP an hour?', a: `Of the methods listed here: ${listed(best.map((r) => `${r.name} (${r.skill}, ${upTo(r)} XP)`))}.` },
      { q: 'What is the most profitable AFK training?', a: `${listed(money.map(earnText))}. Gp figures move with Grand Exchange prices.` },
      { q: 'Which skills can you train AFK?', a: `This page has methods for ${listed(named)}. Other skills have low effort methods, but none that run for long on one click.` },
    ],
  }
}

function moneyList() {
  const seen = new Set()
  const rows = []
  for (const r of top(rowsFor(skillOrder, (m) => m.gpPerHour > 0), (x) => x.gp)) {
    // The same activity listed under two skills (bake pie for Magic and Cooking) earns once.
    const key = `${r.name}|${r.gp}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push(r)
  }
  const afkOnes = rows.filter((r) => r.intensity === 'AFK').slice(0, 3)
  const early = rows.filter((r) => r.minLevel <= 30 && !r.needs).slice(0, 3)
  return {
    path: MONEY_PATH,
    slug: '',
    kind: 'money',
    label: 'Money making',
    title: 'OSRS Money Making with Skills: GP/hr by Level | TickGains',
    h1: 'OSRS Skilling Money Makers',
    // No count here: live prices change how many methods pay.
    description: 'Ways to make money while training skills in OSRS, ranked by gp an hour, with the level and requirements for each and the XP you gain.',
    intro: 'These are training methods that pay: you earn gp and gain XP at the same time. Boss and monster drops are not here. Enter your level and pick a skill to see what you can do now.',
    rows,
    low: [],
    faq: [
      { q: 'What is the most profitable skilling method in OSRS?', a: `Of the methods listed here: ${listed(rows.slice(0, 3).map(earnText))}. Check the requirements: the best earners ask the most.` },
      { q: 'What is the best AFK money making method with skills?', a: `${listed(afkOnes.map(earnText))}.` },
      { q: 'How can I make money at a low level?', a: `Of those with no requirement listed: ${listed(early.map(earnText))}.` },
    ],
  }
}

/** Every list page, hub first. */
export function allTrainingLists() {
  return [afkHub(), ...AFK_TOPICS.map(topicList), moneyList()]
}

/** The AFK page that covers a skill, as { path, label }, or null. */
export const afkGuideFor = (skill) => {
  const topic = AFK_TOPICS.find((t) => t.skills.includes(skill) || (skill === 'Hitpoints' && t.slug === 'melee'))
  return topic ? { path: `${AFK_PATH}/${topic.slug}`, label: `AFK ${topic.name} guide` } : null
}
