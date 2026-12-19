// What each Wrapped slide looks like on screen: its colour, the game art on it, and where a title sits in the set. The share pictures are drawn by
// the server from its own copy of these choices (server/src/utils/wrappedLooks.js), which the live server needs; a test keeps the two the same.
import { themeByKey, themeVars } from '@/data/profileThemes'

export const SLIDE_LOOKS = {
  xp: 'skill99:Woodcutting',
  skill: 'midnight',
  day: 'firekeeper',
  streak: 'combat126',
  levels: 'total2000',
  nines: 'billion',
  milestones: 'plum',
  bosses: 'maxed',
  extras: 'skill99:Farming',
}

/** The titles in the order a year is matched against them, each with its own colour. A title's number in the set is its place here. */
export const TITLE_LOOKS = {
  completionist: 'billion',
  maxer: 'combat126',
  marathoner: 'total2000',
  grinder: 'firekeeper',
  specialist: 'midnight',
  sprinter: 'skill99:Firemaking',
  allrounder: 'plum',
  adventurer: 'skill99:Woodcutting',
}

export const titleNumber = (key) => Math.max(Object.keys(TITLE_LOOKS).indexOf(key), 0) + 1
export const titleCount = Object.keys(TITLE_LOOKS).length

export const lookFor = (slide, personaKey) => (slide === 'persona' ? TITLE_LOOKS[personaKey] : SLIDE_LOOKS[slide]) || ''

/** The colour variables of one slide. `worn` is the key of a theme the player wears, which then goes on every slide. */
export function stageStyle(slide, personaKey, worn = '') {
  const theme = themeByKey(worn) || themeByKey(lookFor(slide, personaKey))
  if (!theme) return {}
  const vars = themeVars(theme)
  return { ...vars, '--wr-glow': vars['--bg-glow'], '--wr-mid': vars['--panel'], '--wr-edge': vars['--bg-edge'] }
}

const detail = (name) => `${name}_detail.png`
/** A cape's full drawing, from the name of its small picture (utils/capeImage.js capeFile). */
export const capeArt = (file) => file.replace(/\.png$/, '_detail.png')

const TITLE_ART = {
  completionist: detail('Max_cape'),
  marathoner: detail('Boots_of_lightness'),
  grinder: detail('Dragon_pickaxe'),
  sprinter: detail('Stamina_potion(4)'),
  adventurer: detail("Explorer's_ring_4"),
}

/** The wiki file that stands for a title. The Maxer and the Specialist wear their own cape: the newest 99, or the top skill. The All-Rounder has
 * the top skill's item where there is room for only one picture (see titleCluster). */
export function titleArt(data, capeFile) {
  const key = data.persona.key
  const newest = [...(data.ninetyNines || [])].sort((a, b) => String(a.day || '').localeCompare(String(b.day || ''))).pop()
  const skill = key === 'maxer' ? newest?.skill : key === 'specialist' ? data.skills[0]?.skill : ''
  if (key === 'allrounder') return skillArt(data.skills[0]?.skill) || TITLE_ART.adventurer
  return skill ? capeArt(capeFile(skill)) : TITLE_ART[key] || TITLE_ART.adventurer
}

/** The All-Rounder's card shows the items of the skills that made the year, not one thing. Nothing for the other titles. */
export const titleCluster = (data) => (data.persona.key === 'allrounder' ? data.skills.map((s) => skillArt(s.skill)).filter(Boolean).slice(0, 5) : [])

const SKILL_ITEMS = {
  Attack: 'Abyssal_whip',
  Strength: 'Dragon_warhammer',
  Defence: 'Dragon_defender',
  Hitpoints: 'Saradomin_brew(4)',
  Ranged: 'Toxic_blowpipe',
  Magic: "Ahrim's_staff",
  Prayer: 'Dragon_bones',
  Runecraft: 'Pure_essence',
  Construction: 'Saw',
  Agility: 'Graceful_hood',
  Herblore: 'Super_combat_potion(4)',
  Thieving: 'Rogue_mask',
  Crafting: 'Dragonstone',
  Fletching: 'Magic_shortbow',
  Slayer: 'Slayer_helmet',
  Hunter: 'Black_chinchompa',
  Mining: 'Dragon_pickaxe',
  Smithing: 'Rune_platebody',
  Fishing: 'Dragon_harpoon',
  Cooking: 'Shark',
  Firemaking: 'Bruma_torch',
  Woodcutting: 'Dragon_axe',
  Farming: 'Magic_secateurs',
  Sailing: 'Spyglass',
}

/** The big item that stands for a skill on its slides, or nothing for a skill there is no picture for. */
export const skillArt = (skill) => (SKILL_ITEMS[skill] ? detail(SKILL_ITEMS[skill]) : '')
export const SKILLS_WITH_ART = Object.keys(SKILL_ITEMS)

/** The big clue scroll and the XP lamp. */
export const CLUE_ART = detail('Clue_scroll_(master)')
export const LAMP_ART = detail('Antique_lamp')

/** How big the streak's fire is: a month without a day off is a bonfire. */
export const fireFor = (days) => (days >= 30 ? 'bonfire' : days >= 7 ? 'campfire' : 'ember')

/** The faint art behind a slide, where the slide has no skill picture of its own to use. */
export const BACKDROP_ART = {
  milestones: detail('Quest_point_cape'),
}
