// A profile theme's colours for the share pictures drawn here. The live server has no copy of the site's src folder, so this repeats the hues of
// src/data/profileThemes.js; tests/server/themeColours.spec.js checks every theme comes out the same as on the site.

// [ground hue, saturation], [accent hue, saturation]
const SKILLS = {
  Attack: [[8, 66], [44, 72]], Defence: [[232, 42], [222, 70]], Strength: [[150, 50], [34, 62]], Hitpoints: [[352, 14], [8, 82]], Ranged: [[76, 54], [66, 52]],
  Prayer: [[262, 10], [48, 58]], Magic: [[232, 44], [42, 58]], Cooking: [[283, 56], [40, 56]], Woodcutting: [[40, 42], [100, 52]], Fletching: [[188, 62], [68, 54]],
  Fishing: [[213, 46], [205, 72]], Firemaking: [[26, 74], [45, 94]], Crafting: [[24, 42], [32, 46]], Smithing: [[62, 12], [210, 28]], Mining: [[84, 10], [32, 62]],
  Herblore: [[114, 62], [96, 58]], Agility: [[237, 52], [46, 66]], Thieving: [[314, 36], [322, 50]], Slayer: [[345, 8], [2, 68]], Farming: [[112, 44], [80, 56]],
  Runecraft: [[70, 9], [28, 88]], Hunter: [[48, 28], [36, 50]], Construction: [[34, 24], [38, 42]], Sailing: [[208, 54], [192, 56]],
}
// [hue, saturation], and whether it is one of the deeper "mastery" looks
const OTHERS = {
  midnight: [[222, 38]], plum: [[292, 32]], stone: [[32, 5]], firekeeper: [[22, 88]], eternal: [[12, 92], true],
  total2000: [[168, 42]], billion: [[46, 90]], combat126: [[2, 78]], maxed: [[352, 78], true],
}
// The wiki's pictures of the capes. Its item names are not always the skill's name (see src/utils/capeImage.js).
const CAPE_NAMES = { Ranged: 'Ranging', Construction: 'Construct.' }
const capeUrl = (skill, trimmed) => `https://oldschool.runescape.wiki/images/${trimmed && skill === 'Woodcutting' ? 'Woodcut.' : CAPE_NAMES[skill] || skill}_cape${trimmed ? '(t)' : ''}.png`

function hslRgb(h, s, l) {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}
const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`

function lookOf(key) {
  if (OTHERS[key]) {
    const [ground, deep] = OTHERS[key]
    return { ground, accent: ground, deep: !!deep }
  }
  const [kind, skill] = String(key).split(':')
  if (!Object.hasOwn(SKILLS, skill) || !['skill99', 'skill200'].includes(kind)) return null
  const [ground, accent] = SKILLS[skill]
  return { ground, accent, deep: kind === 'skill200', skill }
}

/** The colours of a worn theme ({ key, trimmed }), with the web address of its cape's picture ('' without one). Null for no theme or an unknown one. */
export function themeColours(worn) {
  const look = worn && lookOf(worn.key)
  if (!look) return null
  const { ground: [h, s], accent: [a, as], deep, skill } = look
  const c = (sat, light) => hex(hslRgb(h, Math.min(100, sat), light))
  const accent = Math.min(94, deep ? as + 14 : as)
  const lift = a >= 205 && a <= 295 ? 6 : 0
  const gold = hslRgb(a, accent, (deep ? 66 : 64) + lift)
  return {
    bg: c(s * (deep ? 0.52 : 0.3), deep ? 6.5 : 7.5),
    edge: hex(hslRgb(h, s * (deep ? 0.6 : 0.34), deep ? 3.5 : 4.5)),
    glow: c(s * (deep ? 0.72 : 0.42), deep ? 17 : 12.5),
    panel: c(s * (deep ? 0.46 : 0.28), deep ? 10 : 10.5),
    panelAlt: c(s * (deep ? 0.46 : 0.28), 13.5),
    border: c(s * (deep ? 0.55 : 0.32), deep ? 22 : 19.5),
    borderStrong: c(s * (deep ? 0.58 : 0.34), deep ? 34 : 29),
    text: c(s * 0.35, 91),
    muted: c(s * 0.2, 66),
    gold: hex(gold),
    goldBright: hex(hslRgb(a, accent, (deep ? 78 : 74) + lift)),
    goldRgb: gold.join(', '),
    cape: skill ? capeUrl(skill, deep || !!worn.trimmed) : worn.key === 'maxed' ? capeUrl('Max', false) : '',
  }
}
