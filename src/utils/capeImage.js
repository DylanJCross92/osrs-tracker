import { gameImage } from '@/utils/gameImage'

// The wiki's pictures of the capes. Its item names are not always the skill's name.
const CAPE_NAMES = { Ranged: 'Ranging', Construction: 'Construct.' }

/** The wiki's file name for a skill cape (or 'Max'). */
export const capeFile = (skill) => `${CAPE_NAMES[skill] || skill}_cape.png`

/** A skill cape (or 'Max') as the wiki pictures it: the little inventory icon, or with `detail` the full render. */
export function capeImage(skill, { trimmed = false, detail = false } = {}) {
  const name = trimmed && skill === 'Woodcutting' ? 'Woodcut.' : CAPE_NAMES[skill] || skill
  const file = `${name}_cape${trimmed ? '(t)' : ''}`
  return detail ? gameImage('render', `${file}_detail.png`) : gameImage('wiki', `${file}.png`)
}
