// What is drawn behind a themed profile header: for each skill, someone training it in its cape; for the earned themes, their own moment.
// A scene is a list of sprites placed on a grid SCENE.width by SCENE.height pixels, the ground along the bottom. The action sits around
// SCENE.focus, which the header keeps clear of the writing; scenery fills the rest. `anim` names a motion (see .sc-* in main.css).
import * as S from './themeSprites'

export const SCENE = { width: 400, height: 38, ground: 34, focus: 225 }
const { width: W, ground: G } = SCENE

const width = (sprite) => sprite[0].length

/** A sprite standing with its feet on `base`. */
const stand = (sprite, x, o = {}, base = G) => ({ sprite, x, y: base - sprite.length * (o.scale || 1), ...o })
/** A sprite with its top left corner at x, y. */
const at = (sprite, x, y, o = {}) => ({ sprite, x, y, ...o })

/** Scenery along the whole width, every `step` pixels, leaving the middle of the action (from..to) clear. */
function across(step, make, { start = 4, from = 200, to = 262 } = {}) {
  const out = []
  for (let x = start, i = 0; x < W - 6; x += step, i++) {
    const items = [make(x, i)].flat()
    const right = Math.max(...items.map((it) => it.x + width(it.sprite) * (it.scale || 1)))
    if (right < from || x > to) out.push(...items)
  }
  return out
}

/** The strip underfoot: a line of `top`, then `body` flecked with `fleck`. */
function ground(top, body, fleck, { anim = '', shift = 0, from = 0, to = W } = {}) {
  const rows = [0, 1, 2, 3].map((r) => Array.from({ length: to - from }, (_, x) => (r === 0 ? ((x + shift) % 11 < 9 ? top : body) : (x * 7 + r * 13 + shift) % 23 === 0 ? fleck : body)).join(''))
  return { sprite: rows, x: from, y: G, anim }
}
const water = () => [ground('c', 'U', 'u', { anim: 'a' }), ground('u', 'U', 'c', { anim: 'b', shift: 5 })]
const grass = () => [ground('l', 'L', 'e')]
const earth = () => [ground('n', 'B', 'b')]
const stone = () => [ground('g', 'G', 't')]

/** Two drawings taking turns. */
const turns = (a, b) => [{ ...a, anim: 'a' }, { ...b, anim: 'b' }]

/** Someone at work: the figure, and its tool in two positions, each drawn from the hand. */
function worker(x, up, down, { body = S.HERO, upAt = [9, 1], downAt = [9, 8], swap } = {}) {
  const hero = stand(body, x, { swap })
  return [hero, ...turns(at(up, x + upAt[0], hero.y + upAt[1]), at(down, x + downAt[0], hero.y + downAt[1]))]
}

/** Little things drifting up (embers, bubbles, hearts) or down (leaves, water), each on its own beat. */
const motes = (sprite, anim, points, o = {}) => points.map(([x, y], i) => at(sprite, x, y, { anim, delay: (i * 0.47) % 2.6, ...o }))
const stars = (n = 26, max = 16) => Array.from({ length: n }, (_, i) => at(i % 5 === 0 ? S.STAR : S.DOT_STAR, (i * 61 + 9) % W, (i * 7) % max, { anim: 'twinkle', delay: (i % 9) * 0.31, opacity: 0.8 }))
const fire = (x, o = {}) => [S.FLAME_A, S.FLAME_B, S.FLAME_C].map((f, i) => stand(f, x, { anim: `f${i + 1}`, ...o }, o.base ?? G - 1))
const smallFire = (x, base = G) => turns(stand(S.FLICKER_A, x, {}, base), stand(S.FLICKER_B, x, {}, base))
const embers = (x, spread, n, top = 20) => motes(S.EMBER, 'rise', Array.from({ length: n }, (_, i) => [x + ((i * 17) % spread), top + ((i * 5) % 10)]))
const sparks = (x, y) => [[0, 0, 7, -5], [2, 2, 10, 1], [-1, -2, 3, -9], [3, -1, 12, -6]].map(([ox, oy, dx, dy], i) => at(S.SPARK, x + ox, y + oy, { anim: 'burst', dx, dy, delay: i * 0.05 }))

/** A wall with battlements, in the distance. */
function wall(from, to, height) {
  const rows = Array.from({ length: height }, (_, r) => Array.from({ length: to - from }, (_, x) => (r < 3 ? (x % 8 < 5 ? 'g' : '.') : r % 4 === 3 || (x + (Math.floor(r / 4) % 2) * 4) % 9 === 0 ? 'G' : 't')).join(''))
  return stand(rows, from, { opacity: 0.55 })
}
/** A town house with lit windows, for running over. */
function house(x, w, h) {
  const rows = Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => (r === 0 ? 'r' : r === 1 ? 'R' : r > 3 && r % 5 < 2 && c % 6 > 1 && c % 6 < 4 ? ((c + r + x) % 3 ? 'y' : 'G') : c === 0 || c === w - 1 ? 'G' : 't')).join(''))
  return stand(rows, x)
}
/** A heartbeat running the width of the header. */
function heartbeat() {
  const beat = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, -2, -1, 0, 0, 2, -5, -10, -4, 4, 6, 2, 0, 0, 0, -2, -3, -3, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  const rows = Array.from({ length: 20 }, () => Array(W).fill('.'))
  let last = 12
  for (let x = 0; x < W; x++) {
    const y = 12 + beat[x % beat.length]
    for (let r = Math.min(last, y); r <= Math.max(last, y); r++) rows[r][x] = 'r'
    last = y
  }
  return at(rows.map((r) => r.join('')), 0, 10, { anim: 'pulse', opacity: 0.75 })
}

const SCENES = {
  Attack: () => [
    ...stone(),
    ...across(46, (x, i) => (i % 2 ? stand(S.FLAG, x) : stand(S.DUMMY, x))),
    ...worker(212, S.SWORD_UP, S.SWORD_OUT, { upAt: [8, 1], downAt: [9, 7] }),
    stand(S.DUMMY, 232, { anim: 'shake' }),
    ...sparks(232, 26),
  ],
  Strength: () => {
    const hero = stand(S.HERO_FRONT, 222)
    return [
      ...stone(),
      ...across(44, (x) => stand(S.RACK, x)),
      stand(S.RACK, 196), stand(S.RACK, 244),
      hero,
      { ...at(S.BARBELL, 217, hero.y + 6), anim: 'a', slow: true },
      { ...at(S.ARMS_UP, 222, hero.y - 1), anim: 'b', slow: true },
      { ...at(S.BARBELL, 217, hero.y - 4), anim: 'b', slow: true },
      ...motes(S.DROP, 'fall', [[219, 18], [234, 20]]),
    ]
  },
  Defence: () => {
    const hero = stand(S.HERO, 214)
    return [
      wall(0, W, 17),
      ...stone(),
      ...across(52, (x) => stand(S.BANNER, x, {}, 24)),
      hero, at(S.SHIELD, 221, hero.y + 4),
      ...[[258, 22, 0], [262, 26, 0.9], [266, 29, 1.7]].map(([x, y, delay]) => at(S.ARROW, x, y, { flip: true, anim: 'fly', dx: -28, delay })),
      ...sparks(231, 26),
    ]
  },
  Hitpoints: () => {
    const hero = stand(S.HERO, 212)
    return [
      heartbeat(),
      ...stone(),
      ...across(40, (x, i) => stand(S.HEART, x, { anim: 'beat', delay: (i % 4) * 0.3, opacity: 0.7 }, 12 + (i % 3) * 4)),
      hero, ...turns(at(S.MEAT, 221, hero.y + 3), at(S.MEAT, 222, hero.y + 7)),
      stand(S.HEART, 238, { anim: 'beat', scale: 2 }, 28),
      ...motes(S.HEART, 'rise', [[230, 22], [252, 24], [201, 24]]),
    ]
  },
  Ranged: () => {
    const hero = stand(S.HERO, 204)
    return [
      ...grass(),
      ...across(54, (x, i) => (i % 2 ? stand(S.PINE, x) : stand(S.TARGET, x))),
      hero, at(S.BOW, 213, hero.y + 2),
      stand(S.TARGET, 244, { scale: 1 }),
      at(S.ARROW, 244, 22), at(S.ARROW, 242, 27),
      ...[0, 0.9].map((delay) => at(S.ARROW, 217, hero.y + 7, { anim: 'fly', dx: 26, delay, fast: true })),
    ]
  },
  Prayer: () => [
    ...stone(),
    ...across(46, (x, i) => (i % 2 ? at(S.WINDOW, x, 6, { opacity: 0.8 }) : turns(stand(S.CANDLE_A, x), stand(S.CANDLE_B, x)))),
    at(S.WINDOW, 232, 3, { opacity: 0.9 }),
    stand(S.HERO_CROUCH, 212),
    stand(S.ALTAR, 228),
    stand(S.BONE, 234, {}, 26),
    ...turns(stand(S.CANDLE_A, 249), stand(S.CANDLE_B, 249)),
    ...motes(S.DOT_STAR, 'rise', [[230, 22], [236, 20], [243, 23], [239, 18], [233, 24], [246, 19]]),
    ...motes(S.BONE, 'rise', [[236, 19]]),
  ],
  Magic: () => {
    const hero = stand(S.HERO, 206)
    return [
      ...stars(),
      ...stone(),
      ...across(82, (x) => stand(S.TOWER, x)),
      ...across(37, (x, i) => at(S.RUNE, x + 12, 8 + (i % 3) * 5, { anim: 'bob', delay: (i % 5) * 0.4, swap: { X: 'urlypc'[i % 6] }, opacity: 0.8 })),
      hero, at(S.STAFF, 214, hero.y - 2),
      ...[0, 1.1].map((delay) => at(S.ORB, 219, hero.y - 3, { anim: 'fly', dx: 30, delay })),
      stand(S.DUMMY, 252, { anim: 'shake' }),
      ...motes(S.DOT_STAR, 'rise', [[216, 14], [213, 18], [219, 16]]),
    ]
  },
  Cooking: () => {
    const hero = stand(S.HERO, 211)
    return [
      ...earth(),
      ...across(48, (x, i) => (i % 2 ? [stand(S.CAULDRON, x, { swap: { X: 'o' } }), at(S.STEAM, x + 5, 18, { anim: 'rise', delay: i * 0.4 })] : [at(S.SHELF, x, 14), ...[0, 1, 2].map((n) => at(S.POTION, x + 2 + n * 8, 6, { swap: { X: 'nyr'[n] } }))])),
      hero, ...turns(at(S.PAN, 219, hero.y + 7), at(S.PAN, 219, hero.y + 6)),
      stand(S.RANGE, 232),
      at(S.FISH, 221, hero.y + 1, { anim: 'jump', dx: 2, dy: -9, swap: { u: 'o', c: 'n', U: 'b' } }),
      ...motes(S.STEAM, 'rise', [[236, 14], [241, 17], [233, 19]]),
    ]
  },
  Woodcutting: () => [
    ...grass(),
    ...across(23, (x, i) => (i % 4 === 3 ? stand(S.STUMP, x) : i % 4 === 1 ? stand(S.PINE, x) : stand(S.TREE, x, { opacity: i % 2 ? 0.75 : 1 })), { from: 196, to: 264 }),
    stand(S.LOG, 196),
    ...worker(214, S.AXE_UP, S.AXE_DOWN),
    stand(S.TREE, 231, { anim: 'shake', scale: 1.6 }),
    ...sparks(233, 29).map((s) => ({ ...s, sprite: ['n.', '.b'] })),
    ...motes(S.LEAF, 'fall', [[236, 10], [248, 8], [252, 14], [188, 10], [270, 12], [120, 9], [330, 11]]),
    stand(S.STUMP, 256), stand(S.LOG, 266),
  ],
  Fletching: () => {
    const hero = stand(S.HERO, 211)
    return [
      ...earth(),
      ...across(40, (x, i) => (i % 2 ? stand(S.ARROWS, x) : stand(S.BOWS, x, {}, 24))),
      hero, ...turns(at(S.KNIFE, 220, hero.y + 6), at(S.KNIFE, 223, hero.y + 7)),
      stand(S.TABLE, 227), stand(S.ARROWS, 237, {}, 28),
      stand(S.BOWS, 250),
      ...motes(S.FEATHER, 'fall', [[198, 8], [226, 6], [252, 10], [150, 8], [300, 7], [90, 9]]),
    ]
  },
  Fishing: () => {
    const hero = stand(S.HERO, 204, {}, 31)
    const tipX = 204 + 24
    return [
      ...water(),
      ...across(70, (x) => at(S.CLOUD, x, 2, { anim: 'drift', opacity: 0.45 })),
      { sprite: ['nnnnnnnnnnnnnnnnnnnnnnnn', 'bbbbbbbbbbbbbbbbbbbbbbbb', 'bBbbbBbbbbBbbbbBbbbbBbbb', '..B........B.........B..', '..B........B.........B..', '..B........B.........B..', '..B........B.........B..'], x: 194, y: 31 },
      hero, at(S.ROD, 213, hero.y + 1),
      at(Array.from({ length: 33 - (hero.y + 1) }, () => 'w'), tipX, hero.y + 2, { opacity: 0.7 }),
      stand(['.r.', 'rrr', 'www'], tipX - 1, { anim: 'bob' }, 35),
      ...[[242, 0], [168, 1.3], [112, 0.6], [292, 1.9], [344, 0.9]].map(([x, delay]) => at(S.FISH, x, 30, { anim: 'jump', dx: -14, dy: -16, delay, slow: true })),
      stand(['..XXXX..', 'XXXXXXXX', 'nnnnnnnn'], 197, { swap: { X: 'c' } }, 31),
    ]
  },
  Firemaking: () => [
    ...earth(),
    ...across(15, (x, i) => [stand(['.bbbbbn.', 'BbbbBbnn'], x), ...smallFire(x + 1, G - 2).map((f) => ({ ...f, delay: (i % 4) * 0.11 }))], { from: 200, to: 256 }),
    stand(S.HERO_CROUCH, 213),
    stand(S.LOGS, 229), ...fire(230, { base: G - 2 }),
    ...sparks(228, 30),
    ...embers(231, 12, 10, 12),
    stand(S.LOGS, 250), stand(S.LOGS, 266),
  ],
  Crafting: () => [
    ...earth(),
    ...across(42, (x, i) => (i % 2 ? [stand(S.TABLE, x), stand(S.GEM, x + 3, { swap: { X: 'urlp'[i % 4] } }, 28), stand(S.GEM, x + 12, { swap: { X: 'cyru'[i % 4] } }, 28)] : stand(S.WHEEL, x, { opacity: 0.8 }))),
    stand(S.HERO_SIT, 212),
    stand(S.WHEEL, 227),
    ...turns(stand(['n..', '.n.', '..n'], 234, {}, 28), stand(['..n', '.n.', 'n..'], 234, {}, 28)),
    ...['u', 'r', 'l'].map((X, i) => stand(S.GEM, 248 + i * 9, { swap: { X }, anim: 'bob', delay: i * 0.5, scale: i === 1 ? 1.5 : 1 }, 30 - (i === 1 ? 8 : 0))),
    ...motes(S.STAR, 'twinkle', [[246, 14], [262, 22], [274, 17], [195, 12]]),
  ],
  Smithing: () => [
      ...stone(),
      ...across(58, (x, i) => (i % 2 ? [stand(S.ANVIL, x, { opacity: 0.8 })] : [stand(S.FURNACE, x), at(S.EMBER, x + 7, 20, { anim: 'rise', delay: i * 0.3 })])),
      stand(S.FURNACE, 188),
      ...worker(213, S.HAMMER_UP, S.HAMMER_DOWN, { upAt: [9, 2], downAt: [9, 8] }),
      stand(S.ANVIL, 227), stand(S.HOTBAR, 229, {}, 27),
      ...sparks(233, 25), ...sparks(229, 25).map((s) => ({ ...s, dx: -s.dx })),
      ...embers(193, 6, 6, 18),
  ],
  Mining: () => [
    ...across(19, (x, i) => at(S.STALACTITE, x, i % 3 === 0 ? 0 : -3, { opacity: 0.8 }), { from: 999, to: -1 }),
    ...stone(),
    ...across(31, (x, i) => (i % 3 === 2 ? stand(S.CRYSTAL, x, { swap: { X: 'cpl'[i % 3] }, anim: 'pulse' }) : stand(S.ROCK, x, { swap: { X: 'oyucre'[i % 6] } }))),
    ...worker(213, S.PICK_UP, S.PICK_DOWN),
    stand(S.ROCK, 229, { swap: { X: 'y' }, scale: 1.4, anim: 'shake' }),
    ...sparks(231, 27),
    stand(S.CRYSTAL, 252, { swap: { X: 'c' }, scale: 1.5, anim: 'pulse' }),
    at(S.LANTERN, 200, 8, { anim: 'sway' }),
    at(['G', 'G', 'G', 'G', 'G', 'G', 'G', 'G'], 202, 0),
  ],
  Herblore: () => {
    const hero = stand(S.HERO, 211)
    return [
      ...earth(),
      ...across(40, (x, i) => [at(S.SHELF, x, 18), ...[0, 1, 2].map((n) => at(S.POTION, x + 1 + n * 8, 10, { swap: { X: 'rlupyc'[(i + n) % 6] } })), ...(i % 2 ? [stand(S.TUFT, x + 6)] : [stand(S.CAULDRON, x + 4, { swap: { X: 'p' } })])]),
      hero, ...turns(at(S.POTION, 220, hero.y + 2, { swap: { X: 'r' } }), at(S.POTION, 223, hero.y + 4, { swap: { X: 'r' } })),
      ...motes(['r', 'r'], 'fall', [[225, 24], [226, 22]]),
      stand(S.CAULDRON, 228, { swap: { X: 'e' }, scale: 1.2 }),
      ...motes(S.BUBBLE, 'rise', [[230, 20], [236, 18], [240, 21], [233, 16], [243, 19]], { swap: { c: 'e' } }),
      stand(S.TUFT, 250), stand(S.CROP, 258),
    ]
  },
  Agility: () => [
    at(S.MOON, 262, 2),
    ...stars(18, 12),
    ...across(27, (x, i) => house(x, 20, 9 + ((i * 7) % 9)), { from: 192, to: 266 }),
    house(190, 24, 12), house(238, 26, 14),
    at(Array(1).fill('n'.repeat(24)), 214, 22),
    ...stone(),
    at(S.HERO_LEAP, 210, 10, { anim: 'leap', dx: 26, dy: -2 }),
    stand(S.FLAG, 254, {}, 20),
  ],
  Thieving: () => [
    at(S.MOON, 188, 1),
    ...stars(),
    ...stone(),
    ...across(62, (x, i) => (i % 2 ? [at(S.LANTERN, x + 4, 12, { anim: 'pulse' }), at(Array(16).fill('G'), x + 6, 18)] : house(x, 24, 14))),
    stand(S.HERO_MASKED, 209, { anim: 'sneak' }),
    stand(S.STALL, 229),
    stand(S.HERO, 254, { flip: true, swap: { C: 'u', D: 'U', E: 'y' } }),
    ...motes(S.COIN, 'fly', [[233, 25], [237, 24]], { dx: -14 }),
    ...motes(S.STAR, 'twinkle', [[231, 22], [244, 20]]),
  ],
  Slayer: () => [
    ...across(23, (x, i) => at(S.STALACTITE, x, i % 2 ? 0 : -3, { opacity: 0.7 }), { from: 999, to: -1 }),
    ...stone(),
    ...across(41, (x, i) => [at(S.EYES, x + 6, 14 + (i % 3) * 5, { anim: 'blink', delay: (i % 5) * 0.7 }), ...(i % 2 ? [stand(S.SKULL, x)] : [stand(S.ROCK, x, { swap: { X: 't' }, opacity: 0.7 })])]),
    ...worker(210, S.SWORD_UP, S.SWORD_OUT, { upAt: [8, 1], downAt: [9, 7] }),
    stand(S.DEMON, 232, { anim: 'bob', scale: 1.4 }, G - 1),
    stand(S.SKULL, 258), stand(S.BONE, 266),
    ...motes(S.EMBER, 'rise', [[236, 22], [250, 24], [243, 18]], { swap: { o: 'r' } }),
  ],
  Farming: () => {
    const hero = stand(S.HERO, 209)
    return [
      at(S.SUN, 262, 1, { anim: 'pulse' }),
      ...earth(),
      ...across(11, (x, i) => (i % 9 === 4 ? stand(S.FENCE, x) : i % 2 ? stand(S.SPROUT, x) : stand(S.CROP, x, { anim: 'sway', delay: (i % 6) * 0.3 })), { from: 202, to: 262 }),
      stand(S.SCARECROW, 188),
      hero, at(S.CAN, 218, hero.y + 6),
      ...motes(S.DROP, 'fall', [[229, 25], [231, 26], [228, 27], [232, 24]], { quick: true }),
      stand(S.CROP, 229, { scale: 1.3 }), stand(S.CROP, 241, { scale: 1.6, anim: 'sway' }), stand(S.SPROUT, 254),
    ]
  },
  Runecraft: () => [
    ...stars(20, 14),
    ...stone(),
    ...across(34, (x, i) => (i % 2 ? stand(S.PILLAR, x, { opacity: 0.8 }) : at(S.RUNE, x, 12 + (i % 3) * 4, { swap: { X: 'urlypc'[i % 6] }, anim: 'bob', delay: i * 0.2, opacity: 0.7 }))),
    stand(S.PILLAR, 195), stand(S.PILLAR, 254),
    stand(S.HERO, 210),
    stand(S.ALTAR, 226),
    ...[['u', 220, 13], ['r', 227, 5], ['l', 237, 2], ['y', 246, 8], ['p', 247, 17]].map(([X, x, y], i) => at(S.RUNE, x, y, { swap: { X }, anim: 'orbit', delay: i * 0.55 })),
    ...motes(S.DOT_STAR, 'rise', [[229, 22], [234, 24], [240, 21], [243, 25]]),
  ],
  Hunter: () => [
    ...grass(),
    ...across(14, (x, i) => (i % 5 === 1 ? stand(S.PINE, x) : i % 5 === 3 ? stand(S.TREE, x, { opacity: 0.75 }) : stand(S.TUFT, x))),
    at(S.PRINTS, 190, 29, { opacity: 0.8 }),
    stand(S.HERO_CROUCH, 205),
    stand(S.BOXTRAP, 230),
    stand(S.CHIN, 252, { flip: true, anim: 'hop', dx: -14 }),
    stand(S.CHIN, 270, { anim: 'bob' }),
    stand(S.TUFT, 222), stand(S.TUFT, 246),
  ],
  Construction: () => [
    ...earth(),
    ...across(52, (x, i) => (i % 2 ? [stand(S.PLANKS, x), stand(S.SAW, x + 3, {}, 28)] : stand(S.FRAME, x, { opacity: 0.6 }))),
    stand(S.PLANKS, 191),
    ...worker(214, S.HAMMER_UP, S.HAMMER_DOWN, { upAt: [9, 2], downAt: [9, 8] }),
    stand(S.FRAME, 230, { scale: 1.2 }),
    ...sparks(231, 29).map((s) => ({ ...s, sprite: ['n.', '.n'] })),
    at(S.SAW, 196, 24, { anim: 'sway' }),
  ],
  Sailing: () => [
    ...across(58, (x, i) => at(S.CLOUD, x, 1 + (i % 3) * 3, { anim: 'drift', delay: i * 0.6, opacity: 0.55 }), { from: 999, to: -1 }),
    ...across(76, (x, i) => stand(S.SHIP, x, { anim: 'sail', delay: i * 0.8, opacity: 0.5 }, 35), { from: 190, to: 262 }),
    stand(S.SHIP, 208, { anim: 'sail', scale: 1.4 }, 37),
    ...[[252, 8, 0], [264, 12, 0.3], [196, 6, 0.6]].flatMap(([x, y, d]) => turns(at(S.GULL, x, y), at(S.GULL_B, x, y)).map((g) => ({ ...g, delay: d }))),
    ...water(),
    at(S.FISH, 268, 31, { anim: 'jump', dx: -10, dy: -12, slow: true }),
  ],

  firekeeper: () => [
    ...stars(30, 18),
    at(S.MOON, 262, 1),
    ...across(26, (x, i) => stand(S.PINE, x, { swap: { l: 'L' }, opacity: 0.7, scale: i % 3 === 0 ? 1.4 : 1 }), { from: 180, to: 268 }),
    ...across(64, (x, i) => smallFire(x + 14).map((f) => ({ ...f, delay: (i % 3) * 0.13 })), { from: 180, to: 268 }),
    ...grass(),
    stand(S.TENT, 176, { swap: { k: 'B' } }),
    stand(S.HERO_SIT, 203),
    stand(S.HERO_SIT, 246, { flip: true, swap: { C: 'u', D: 'U', E: 'c' } }),
    stand(S.STONES, 221), stand(S.LOGS, 223, {}, G - 1),
    ...fire(222, { scale: 1.15 }),
    ...embers(222, 17, 16, 10),
  ],
  eternal: () => [
    ...stars(34, 20),
    ...across(24, (x, i) => [stand(S.TORCH, x), ...smallFire(x, G - S.TORCH.length).map((f) => ({ ...f, delay: (i % 4) * 0.11 }))], { from: 192, to: 268 }),
    ...stone(),
    stand(S.HERO, 197),
    stand(S.HERO, 253, { flip: true, swap: { C: 'u', D: 'U', E: 'c' } }),
    stand(S.LOGS, 216, { scale: 2 }),
    ...fire(217, { scale: 2, base: G - 2 }),
    ...fire(226, { scale: 0.8, base: G - 3, swap: { r: 'U', o: 'u', y: 'c', Y: 'w' } }),
    ...turns(at(S.PHOENIX_UP, 192, 1), at(S.PHOENIX_DOWN, 192, 3)).map((p) => ({ ...p, slow: true })),
    ...embers(205, 48, 30, 6),
    ...embers(20, 360, 22, 14),
  ],
  veteran: () => [
    wall(0, W, 20),
    ...stone(),
    ...across(34, (x) => at(S.BANNER, x, 18)),
    stand(S.FLAG, 202, { scale: 1.5 }), stand(S.FLAG, 246, { scale: 1.5, flip: true }),
    stand(S.HERO, 220),
    ...turns(stand(S.CANDLE_A, 213), stand(S.CANDLE_B, 213)),
    ...turns(stand(S.CANDLE_A, 237), stand(S.CANDLE_B, 237)),
  ],
  billion: () => [
    ...stone(),
    ...across(21, (x, i) => stand(S.COINS, x, { scale: i % 3 === 0 ? 1.6 : 1 }), { from: 202, to: 258 }),
    stand(S.HERO, 207),
    stand(S.COINS, 220, { scale: 2.4 }), stand(S.COINS, 241, { scale: 1.7 }), stand(S.COINS, 228, { scale: 1.8 }),
    ...motes(S.COIN, 'fall', Array.from({ length: 18 }, (_, i) => [(i * 47 + 190) % W, 2 + ((i * 7) % 16)])),
    ...motes(S.STAR, 'twinkle', [[224, 16], [246, 18], [234, 10], [200, 12], [266, 22]]),
  ],
  combat: () => [
    wall(0, W, 12),
    ...stone(),
    ...across(40, (x, i) => (i % 2 ? stand(S.FLAG, x) : stand(S.SKULL, x))),
    ...worker(211, S.SWORD_UP, S.SWORD_OUT, { upAt: [8, 1], downAt: [9, 7] }),
    ...turns(at(S.SWORD_UP, 233, 20, { flip: true }), at(S.SWORD_OUT, 230, 26, { flip: true })),
    stand(S.HERO, 240, { flip: true, swap: { C: 'u', D: 'U', E: 'c' } }),
    ...sparks(229, 25), ...sparks(229, 25).map((s) => ({ ...s, dx: -s.dx })),
  ],
  maxed: () => {
    const hero = stand(S.HERO_FRONT, 222)
    return [
      ...stars(20, 20),
      ...stone(),
      ...across(36, (x, i) => at(S.FIREWORK, x, 3 + ((i * 7) % 14), { swap: { X: 'ruylpc'[i % 6] }, anim: 'bloom', delay: (i % 7) * 0.33 })),
      ...across(48, (x) => stand(S.FLAG, x + 20)),
      hero, at(S.ARMS_UP, 222, hero.y - 1),
      ...[['y', 205, 8], ['r', 238, 3], ['c', 248, 17], ['l', 196, 20]].map(([X, x, y], i) => at(S.FIREWORK, x, y, { swap: { X }, anim: 'bloom', delay: i * 0.45, scale: 1.3 })),
      ...smallFire(204), ...smallFire(246),
    ]
  },
}

export const SCENE_KEYS = Object.keys(SCENES)

/** The sprites of a theme's scene. The rarest themes glitter as well. */
export function sceneItems(theme) {
  const make = SCENES[theme?.scene]
  if (!make) return []
  const items = make()
  if (theme.style !== 'mastery') return items
  return [...items, ...motes(S.STAR, 'twinkle', Array.from({ length: 14 }, (_, i) => [(i * 29 + 186) % W, 1 + ((i * 11) % 22)]))]
}

/** A sprite as one SVG path for each colour in it, in the sprite's own pixels. */
export function spritePaths(sprite, swap) {
  const paths = new Map()
  sprite.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const letter = row[x]
      let run = 1
      while (row[x + run] === letter) run++
      if (letter !== '.' && letter !== ' ') {
        const paint = S.COLORS[swap?.[letter] || letter]
        paths.set(paint, `${paths.get(paint) || ''}M${x} ${y}h${run}v1h-${run}z`)
      }
      x += run
    }
  })
  return [...paths].map(([fill, d]) => ({ fill, d }))
}

/** The small fire a campfire theme holds up where a cape theme holds its cape, on a grid of EMBLEM pixels. The rarer one has its phoenix. */
export const EMBLEM = { width: 27, height: 30 }
export function emblemItems(theme) {
  if (theme?.group !== 'fire') return []
  const foot = EMBLEM.height
  const rising = motes(S.EMBER, 'rise', [[9, 20], [16, 18], [12, 22], [18, 23], [7, 24]])
  const items = [stand(S.STONES, 3, {}, foot), stand(S.LOGS, 6, {}, foot - 1), ...fire(7, { base: foot - 2 }), ...rising]
  if (theme.scene !== 'eternal') return items
  return [...items, ...turns(at(S.PHOENIX_UP, 1, 0), at(S.PHOENIX_DOWN, 1, 2)).map((p) => ({ ...p, slow: true }))]
}

/** Placed sprites as an SVG needs them: where each goes, how it moves, and its paths. */
export function drawItems(items) {
  return items.map((it) => {
    const scale = it.scale || 1
    // A mirrored sprite moves in mirrored space too, so its sideways travel is turned back round.
    const dx = it.flip ? -(it.dx || 0) : it.dx || 0
    return {
      transform: it.flip ? `translate(${it.x + it.sprite[0].length * scale} ${it.y}) scale(${-scale} ${scale})` : `translate(${it.x} ${it.y}) scale(${scale})`,
      opacity: it.opacity,
      motion: it.anim ? [`sc-${it.anim}`, { 'sc-slow': it.slow, 'sc-fast': it.fast, 'sc-quick': it.quick }] : null,
      vars: it.anim ? { '--dx': `${dx}px`, '--dy': `${it.dy || 0}px`, animationDelay: `-${it.delay || 0}s` } : null,
      paths: spritePaths(it.sprite, it.swap),
    }
  })
}
