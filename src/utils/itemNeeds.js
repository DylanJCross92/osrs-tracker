// What it takes in levels to use an item goal (data/itemRequirements.js), and which of them a player is still short of.
import { ITEM_REQUIREMENTS } from '@/data/itemRequirements'

/** [{ skill, level }], empty when anyone can use it. */
export const itemNeeds = (item) => Object.entries(ITEM_REQUIREMENTS[item?.id]?.levels || {}).map(([skill, level]) => ({ skill, level }))

/** "Needs 70 Attack and 70 Defence to use the Avernic defender". `levels` narrows it to some of them. */
export function needsText(item, levels = itemNeeds(item)) {
  if (!levels.length) return ''
  const list = levels.map((n) => `${n.level} ${n.skill}`)
  const said = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]
  return `Needs ${said} to use ${ITEM_REQUIREMENTS[item.id].use || 'it'}`
}

export const needsNote = (item) => ITEM_REQUIREMENTS[item?.id]?.note || ''

/** The same as words the planner's search reads ("70 attack 70 defence"), to open a plan for them. */
export const needsQuery = (levels) => levels.map((n) => `${n.level} ${n.skill.toLowerCase()}`).join(' ')
