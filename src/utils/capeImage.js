// The wiki's pictures of the capes. Its item names are not always the skill's name.
const CAPE_NAMES = { Ranged: 'Ranging', Construction: 'Construct.' }

/** A skill cape (or 'Max') as the wiki pictures it: the little inventory icon, or with `detail` the full render. */
export function capeImage(skill, { trimmed = false, detail = false } = {}) {
  const name = trimmed && skill === 'Woodcutting' ? 'Woodcut.' : CAPE_NAMES[skill] || skill
  const file = `${name}_cape${trimmed ? '(t)' : ''}`
  const base = 'https://oldschool.runescape.wiki/images/'
  return detail ? `${base}thumb/${file}_detail.png/150px-${file}_detail.png` : `${base}${file}.png`
}
