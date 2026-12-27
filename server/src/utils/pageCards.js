import { formatXp } from './format.js'
import { levelAtXp, xpAtLevel } from './xp.js'
import { SKILL_NAMES } from '../services/osrsHiscores.service.js'

// What goes on the preview picture of a guide, method or calculator page (drawn by cardImage.service.js renderPageCardPng). Built only from the
// pages the site computes at build time, so a picture can never say something the page does not.
const tone = (gp) => (/^\+/.test(gp) ? 'gain' : /^-/.test(gp) ? 'cost' : 'cream')
const day = (n) => `${n} day${n === '1' ? '' : 's'}`

export function planGuideCard(page) {
  return {
    kicker: 'Plan guide',
    title: page.name,
    subtitle: page.short,
    chips: page.skills.map((s) => ({ skill: s.skill, label: String(s.to) })),
    more: Math.max(page.skills.length - 12, 0),
    tiles: [
      { label: 'XP to gain', value: formatXp(page.totalXp) },
      { label: 'Training time', value: page.hoursText },
      { label: `At ${page.daysAt[0].hoursPerDay} h/day`, value: day(page.daysAt[0].days), tone: 'gold' },
      { label: 'Net GP', value: page.gpText.replace(/ gp$/, ''), tone: tone(page.gpText) },
    ],
    footer: 'tickgains.com',
  }
}

/** The preview picture of /resolutions. It makes no promises about numbers, dates or hours (the picture people post has none either): it says what the page does. */
export function resolutionsCard(year) {
  return {
    kicker: 'New year, new goals',
    title: `Your ${year} OSRS resolutions`,
    subtitle: 'Max cape, quest cape, a 99 or two. Will it fit in the year?',
    tiles: [
      { label: 'Pick', value: 'Your goals' },
      { label: 'Choose', value: 'How to train', tone: 'gold' },
      { label: 'See', value: `If it fits ${year}` },
    ],
    footer: 'tickgains.com',
  }
}

// The titles of the one-tap resolutions (src/utils/resolutions.js PRESETS; a test keeps the two alike).
export const RESOLUTION_PRESET_TITLES = {
  'max-cape': 'Max cape',
  'quest-cape': 'Quest cape',
  'combat-99': 'Combat maxed',
  'all-90': 'Every skill to 90',
  'all-80': 'Every skill to 80',
  'total-2000': '2,000 total level',
  'total-2200': '2,200 total level',
}
const titleCase = (slug) => slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

/**
 * A goal from the page's link ("max-cape", "s-slayer", "g-mining-13034431", "i_twisted-bow_10", each with an optional ".20270601" date) as a chip for
 * the picture: a skill goal gets the skill's own icon and the level, anything else its name. Null for anything that is not one of ours.
 */
export function resolutionChip(token) {
  const [word] = String(token || '').toLowerCase().split('.')
  if (RESOLUTION_PRESET_TITLES[word]) return { label: RESOLUTION_PRESET_TITLES[word] }
  const skillOf = (s) => SKILL_NAMES.find((n) => n.toLowerCase() === s)
  let m = /^s-([a-z]+)$/.exec(word)
  if (m && skillOf(m[1])) return { skill: skillOf(m[1]), label: '99' }
  m = /^g-([a-z]+)-(\d{1,9})$/.exec(word)
  if (m && skillOf(m[1])) {
    const xp = Number(m[2])
    const level = levelAtXp(xp, true)
    return { skill: skillOf(m[1]), label: xpAtLevel(level) === xp ? String(level) : formatXp(xp) }
  }
  m = /^i_([a-z0-9-]{1,40}?)(?:_\d{1,4})?$/.exec(word)
  if (m) return { label: titleCase(m[1]) }
  return null
}

/** The picture of one person's resolutions, built only from what is in the link (?u=name&r=max-cape,s-slayer&h=15), so it can say nothing the link does not. */
export function resolutionsPersonalCard({ u = '', r = '', year }) {
  const name = /^[A-Za-z0-9 _-]{1,12}$/.test(String(u)) ? String(u) : ''
  const chips = String(r).split(',').slice(0, 12).map(resolutionChip).filter(Boolean)
  if (!chips.length) return resolutionsCard(year)
  return {
    kicker: 'New year, new goals',
    title: name ? `${name}'s ${year} OSRS resolutions` : `My ${year} OSRS resolutions`,
    subtitle: `${chips.length} ${chips.length === 1 ? 'goal' : 'goals'} for the year. What are yours?`,
    chips,
    tiles: [{ label: 'Work out yours', value: 'tickgains.com/resolutions', tone: 'gold' }],
    footer: 'tickgains.com',
  }
}

export function methodCard(page) {
  return {
    kicker: `${page.skill} training method`,
    skill: page.skill,
    title: page.name,
    subtitle: `Levels ${page.levels}`,
    tiles: [
      { label: 'XP per hour', value: page.rateText, tone: 'gold' },
      { label: 'GP per hour', value: page.gpText.replace(/ gp\/h$/, '/h').replace(/ gp$/, ''), tone: tone(page.gpText) },
      { label: 'Effort', value: page.intensity },
    ],
    footer: 'tickgains.com',
  }
}

export function methodHubCard(hub) {
  const fastest = [...hub.methods].sort((a, b) => b.avgRate - a.avgRate)[0]
  return {
    kicker: 'Training methods',
    skill: hub.skill,
    title: `${hub.skill} training methods`,
    subtitle: `${hub.methods.length} ways to train, level ${hub.methods[0].minLevel} to 99`,
    tiles: [
      { label: 'Methods', value: String(hub.methods.length) },
      { label: 'Fastest XP per hour', value: fastest.rateText, tone: 'gold' },
    ],
    footer: 'tickgains.com',
  }
}

export function goalCard(goal) {
  const fast = goal.routes.find((r) => r.id === 'fast') || goal.routes[0]
  return {
    kicker: `${goal.skill} calculator`,
    skill: goal.skill,
    title: `${goal.skill} ${goal.label}`,
    subtitle: 'XP, hours and the best methods',
    tiles: [
      { label: 'XP needed', value: formatXp(goal.xp) },
      { label: 'Fastest route', value: fast.hoursText, tone: 'gold' },
      { label: 'Net GP', value: fast.gpText.replace(/ gp$/, ''), tone: tone(fast.gpText) },
    ],
    footer: 'tickgains.com',
  }
}

/** The skill calculator page: the same numbers as its 1 to 99 page, when it has one. */
export function calculatorCard(calc, goal99) {
  if (goal99) return { ...goalCard(goal99), title: `${calc.name} calculator`, subtitle: `Level 1 to 99: XP, hours and methods`, footer: 'tickgains.com' }
  return { kicker: 'Skill calculator', skill: calc.name, title: `${calc.name} calculator`, subtitle: calc.short, tiles: [], footer: 'tickgains.com' }
}
