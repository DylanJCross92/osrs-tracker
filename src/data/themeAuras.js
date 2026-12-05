// What moves around the profile picture under each theme, so a theme is known by more than its colours. Sprites are placed as in the scenes
// (themeScenes.js), on a square of AURA.size pixels with the picture in the middle, AURA.edge in from every side. Everything stays out in
// that margin: the top left corner is the badge's, and the middle of the bottom is the combat level's.
import * as S from './themeSprites'

export const AURA = { size: 76, edge: 10 }
const FOOT = AURA.size

const DUMBBELL = ['MM....MM', 'MM....MM', 'MMmmmmMM', 'MM....MM', 'MM....MM']
const SHIELD = ['mmmmm', 'muwum', 'mwwwm', '.mum.', '..m..']
const HEART = ['.r.r.', 'rxrrr', 'rrrrr', '.rrr.', '..r..']
const HALO = ['..yyyyyyy..', 'yy.......yy', '..yyyyyyy..']
const ORB = ['.cc.', 'cYYc', 'cYYc', '.cc.']
const STREAK = ['cwwwww']
const PAW = ['.n.n.', 'n.n.n', '.nnn.', 'nnnnn', '.n.n.']
const WAVE = ['..cc......cc......cc......cc..', 'cc..cccccc..cccccc..cccccc..cc', 'uuuuuuuuuuuuuuuuuuuuuuuuuuuuuu']
const PETAL = ['xx.', '.xx']
const PEBBLE = ['.gg.', 'gggG', '.GG.']
const DUST = ['n']

// The smallest sprites are drawn larger, or they would be specks beside a phone-sized picture.
const SIZES = new Map([
  [S.EMBER, 2.2], [S.DOT_STAR, 2], [DUST, 2], [PETAL, 2.2], [S.LEAF, 2], [S.BUBBLE, 1.8], [S.STEAM, 1.8], [S.SPARK, 1.8], [S.COIN, 1.7], [ORB, 1.7], [PEBBLE, 1.7],
  [HEART, 1.5], [SHIELD, 1.5], [S.FEATHER, 1.4], [S.SPROUT, 1.5], [S.CRYSTAL, 1.3], [STREAK, 1.3], [PAW, 1.3], [DUMBBELL, 1.2], [S.GEM, 1.2], [S.STAR, 1.3],
])
const at = (sprite, x, y, o = {}) => ({ sprite, x, y, ...o, scale: o.scale || SIZES.get(sprite) || 1 })
/** The same little thing at several points, each on its own beat; `colors` swaps the X in the sprite for one colour after another. */
const many = (sprite, anim, points, { colors, ...o } = {}) => points.map(([x, y], i) => at(sprite, x, y, { anim, delay: (i * 0.47) % 2.6, ...(colors ? { swap: { X: colors[i % colors.length] } } : {}), ...o }))
const turns = (a, b) => [{ ...a, anim: 'a' }, { ...b, anim: 'b' }]
const sparks = (x, y) => [[7, -5], [8, 3], [-7, -4], [-6, 5]].map(([dx, dy], i) => at(S.SPARK, x, y, { anim: 'burst', dx, dy, delay: i * 0.07 }))
const flames = (x, scale = 1) => turns(at(S.FLICKER_A, x, FOOT - 6 * scale, { scale }), at(S.FLICKER_B, x, FOOT - 6 * scale, { scale }))
const embers = (o = {}) => many(S.EMBER, 'rise', [[3, 66], [7, 50], [2, 36], [5, 22], [70, 62], [73, 46], [68, 30], [72, 18], [18, 72], [58, 72]], o)

const AURAS = {
  Attack: () => [at(S.SWORD_UP, 66, 1, { anim: 'bob' }), at(S.SWORD_UP, 1, 58, { flip: true, anim: 'bob', delay: 0.9 }), ...sparks(70, 8), ...sparks(5, 64)],
  Defence: () => many(SHIELD, 'orbit', [[69, 10], [2, 38], [62, 68], [36, 3]]),
  Strength: () => many(DUMBBELL, 'beat', [[66, 16], [1, 36], [58, 69], [38, 3], [6, 66]]),
  Hitpoints: () => many(HEART, 'beat', [[68, 8], [2, 30], [69, 44], [10, 68], [44, 2], [3, 54]]),
  Ranged: () => [
    at(S.ARROW, 14, 3, { anim: 'fly', dx: 50 }),
    at(S.ARROW, 52, 70, { flip: true, anim: 'fly', dx: -46, delay: 0.9 }),
    at(S.ARROW, 12, 70, { anim: 'fly', dx: 10, delay: 0.4 }),
    ...many(S.DOT_STAR, 'twinkle', [[70, 22], [4, 34], [72, 50]]),
  ],
  Prayer: () => [at(HALO, 33, 3, { anim: 'pulse' }), ...many(S.STAR, 'rise', [[1, 60], [3, 38], [69, 64], [70, 36]]), ...many(S.DOT_STAR, 'rise', [[7, 48], [68, 50], [22, 8], [56, 9]])],
  Magic: () => [...many(ORB, 'orbit', [[69, 14], [2, 42], [46, 2], [64, 68]]), ...many(S.STAR, 'twinkle', [[1, 20], [70, 40], [24, 1], [6, 66]])],
  Cooking: () => [...many(S.STEAM, 'rise', [[24, 7], [38, 9], [52, 6], [70, 40], [2, 38]]), ...flames(1), ...flames(70)],
  Woodcutting: () => [...many(S.LEAF, 'fall', [[22, 0], [40, 1], [56, 0], [70, 12], [3, 22], [72, 32], [1, 42], [68, 48], [6, 60], [64, 2], [30, 3]]), at(S.AXE_UP, 66, 1, { anim: 'bob' })],
  Fletching: () => many(S.FEATHER, 'fall', [[24, 0], [66, 6], [1, 24], [68, 34], [2, 46], [46, 0]]),
  Fishing: () => [...many(S.BUBBLE, 'rise', [[3, 62], [6, 44], [1, 28], [69, 64], [71, 44], [66, 24], [50, 8]]), at(S.FISH, 1, 68, { anim: 'jump', dx: 12, dy: -9 }), at(S.FISH, 63, 68, { flip: true, anim: 'jump', dx: -12, dy: -9, delay: 1.2 })],
  Firemaking: () => [...embers(), ...flames(0, 1.4), ...flames(69, 1.4)],
  Crafting: () => many(S.GEM, 'twinkle', [[67, 6], [1, 32], [68, 46], [6, 67], [42, 2], [63, 68]], { colors: ['r', 'u', 'l', 'p'] }),
  Smithing: () => [at(S.ANVIL, 0, 69), ...turns(at(S.HAMMER_UP, 66, 0), at(S.HAMMER_DOWN, 67, 5)), ...sparks(70, 13), ...sparks(6, 64), ...many(S.EMBER, 'rise', [[3, 44], [71, 54], [72, 36]])],
  Mining: () => [...turns(at(S.PICK_UP, 66, 0), at(S.PICK_DOWN, 67, 5)), ...many(S.CRYSTAL, 'bob', [[2, 32], [69, 40], [8, 68], [63, 68]], { colors: ['c', 'y', 'o', 'p'] }), ...sparks(70, 13)],
  Herblore: () => [at(S.POTION, 70, 28, { anim: 'bob', swap: { X: 'l' } }), at(S.POTION, 2, 40, { anim: 'bob', swap: { X: 'p' }, delay: 0.8 }), ...many(S.BUBBLE, 'rise', [[3, 36], [71, 24], [24, 9], [46, 8], [68, 66], [6, 66]], { swap: { c: 'e' } })],
  Agility: () => [
    ...many(STREAK, 'fly', [[5, 16], [2, 34], [6, 52], [73, 22], [74, 44], [30, 4]], { dx: -9 }),
    ...many(S.PRINTS, 'twinkle', [[2, 70], [62, 70]]),
  ],
  Thieving: () => many(S.COIN, 'fall', [[52, 0], [69, 12], [3, 20], [71, 34], [1, 44], [66, 48], [28, 0], [8, 58]]),
  Slayer: () => [at(S.SKULL, 68, 8, { anim: 'bob' }), at(S.SKULL, 3, 66, { anim: 'bob', delay: 1.1 }), at(S.EYES, 1, 38, { anim: 'blink' }), at(S.EYES, 68, 50, { anim: 'blink', delay: 2 }), ...many(S.EMBER, 'rise', [[5, 56], [72, 34]], { swap: { o: 'r' } })],
  Farming: () => [at(S.SUN, 64, 0, { anim: 'pulse' }), ...many(S.SPROUT, 'sway', [[1, 70], [9, 70], [58, 70], [70, 70]]), ...many(S.LEAF, 'twinkle', [[4, 30], [71, 34], [3, 50], [70, 54]])],
  Runecraft: () => many(S.RUNE, 'orbit', [[67, 9], [1, 36], [42, 1], [65, 66]], { colors: ['c', 'o', 'l', 'p'] }),
  Hunter: () => [[2, 66], [4, 52], [1, 38], [3, 24], [68, 10], [71, 24], [68, 38], [70, 52]].map(([x, y], i) => at(PAW, x, y, { anim: 'twinkle', delay: 2.2 - i * 0.27 })),
  Construction: () => [at(S.SAW, 62, 2, { anim: 'sway' }), ...turns(at(S.HAMMER_UP, 0, 56), at(S.HAMMER_DOWN, 1, 61)), ...many(DUST, 'fall', [[66, 12], [70, 18], [73, 10], [68, 28], [3, 28], [7, 36], [72, 44], [40, 2]])],
  Sailing: () => [...turns(at(S.GULL, 24, 1), at(S.GULL_B, 24, 1)), ...turns(at(S.GULL, 62, 5), at(S.GULL_B, 62, 5)), at(WAVE, 0, 71, { anim: 'drift' }), at(WAVE, 46, 71, { anim: 'drift', delay: 4 })],
  firekeeper: () => [...embers(), ...flames(0, 1.5), ...flames(68, 1.5)],
  eternal: () => [...turns(at(S.PHOENIX_UP, 50, -4), at(S.PHOENIX_DOWN, 50, -2)).map((p) => ({ ...p, slow: true })), ...embers(), ...embers({ swap: { o: 'y' } }).map((e) => ({ ...e, delay: e.delay + 1.3 })), ...flames(0, 1.8), ...flames(67, 1.8)],
  veteran: () => many(S.STAR, 'twinkle', [[68, 6], [2, 28], [70, 28], [1, 48], [69, 52], [8, 68], [62, 68], [28, 2], [48, 3]]),
  billion: () => [...many(S.COIN, 'fall', [[20, 0], [34, 1], [48, 0], [62, 2], [71, 14], [2, 18], [68, 30], [4, 36], [71, 46], [1, 52]]), at(S.COINS, 0, 70, {}), at(S.COINS, 66, 70, {})],
  // Two blades crossed over the top, and the dead of many fights.
  combat: () => [at(S.SWORD_UP, 35, 0, {}), at(S.SWORD_UP, 33, 0, { flip: true }), ...sparks(38, 4), ...many(S.SKULL, 'bob', [[1, 68], [68, 68]]), ...many(S.EMBER, 'rise', [[3, 56], [6, 38], [71, 54], [69, 32]], { swap: { o: 'r' } })],
  maxed: () => many(S.FIREWORK, 'bloom', [[64, 0], [0, 30], [67, 34], [30, -2], [2, 64], [63, 64]], { colors: ['r', 'u', 'y', 'l', 'p', 'c'] }),
  midnight: () => [at(S.MOON, 65, 0, {}), ...many(S.STAR, 'twinkle', [[1, 30], [70, 36], [28, 1]]), ...many(S.DOT_STAR, 'twinkle', [[4, 52], [72, 20], [46, 4], [68, 62], [7, 66]])],
  plum: () => many(PETAL, 'fall', [[22, 0], [44, 2], [64, 0], [71, 20], [2, 24], [68, 42], [5, 46]]),
  stone: () => many(PEBBLE, 'bob', [[69, 12], [1, 34], [70, 46], [8, 69], [62, 69], [40, 3]]),
}

const RARE_GLINTS = [[22, 1], [71, 20], [2, 18], [72, 58], [3, 70]]

// The name starts just past the square on the right, so nothing may sit or travel further than this.
const REACH = AURA.size + 1
// How far right of its place something gets as it moves (the sc-* motions in main.css); w is its width.
const SWING = { orbit: () => 2, rise: () => 2, fall: () => 1, sway: () => 1, drift: () => 8, beat: (w) => w * 0.09, bloom: (w) => w * 0.15 }
const travels = (anim) => ['fly', 'burst', 'jump'].includes(anim)

/** Brings an item in from the right: a trip that way is cut short first, then the whole thing is moved over. */
function keepClear(it) {
  const w = it.sprite[0].length * (it.scale || 1)
  let over = it.x + w + (travels(it.anim) ? Math.max(0, it.dx) : SWING[it.anim]?.(w) || 0) - REACH
  if (over <= 0) return it
  const cut = travels(it.anim) && it.dx > 0 ? Math.min(over, it.dx) : 0
  over -= cut
  return { ...it, ...(cut ? { dx: it.dx - cut } : {}), x: it.x - over }
}

/** The sprites around the picture for a theme (none for the site's own colours). The 200M themes glitter as well. */
export function auraItems(theme) {
  const make = AURAS[theme?.scene || theme?.key]
  if (!make) return []
  const items = make()
  return (theme.group === '200m' ? [...items, ...many(S.STAR, 'twinkle', RARE_GLINTS)] : items).map(keepClear)
}
