// Enchant Crossbow Bolt, one training method for each bolt you can enchant (and one for each dragon bolt), so each has its own xp, its own cost and its own
// Grand Exchange limits. A cast enchants ten bolts. The xp an hour is 5,500 casts, the most a player can click by hand (about one cast a tick), which is why
// the effort is High: that is 55,000 bolts an hour, far more than the Grand Exchange will let anyone buy, so the buy limit decides how long it can be kept up.
// The runes listed are the ones that are bought: a staff of the right element covers the elemental runes. The saved gp an hour is the figure at the time it was
// typed in; the live one comes from the recipe and Grand Exchange prices (data/methodEconomy.js).
export const CASTS_PER_HOUR = 5500

const one = (name, qty = 1) => [name, qty]
const STAFF = { air: 'a staff of air', water: 'a staff of water', earth: 'a staff of earth', fire: 'a staff of fire' }

// [gem, Magic level, xp a cast, runes bought, element a staff covers, saved gp an hour, dragon bolts]
const GEMS = [
  ['Opal', 4, 9, [one('Cosmic rune')], 'air', -1_518_000],
  ['Sapphire', 7, 17, [one('Cosmic rune'), one('Mind rune')], 'water', -1_094_000],
  ['Pearl', 24, 29, [one('Cosmic rune')], 'water', -1_903_000],
  ['Emerald', 27, 37, [one('Cosmic rune'), one('Nature rune')], 'air', -4_988_000],
  ['Ruby', 49, 59, [one('Cosmic rune'), one('Blood rune')], 'fire', -7_535_000],
  ['Diamond', 57, 67, [one('Cosmic rune'), one('Law rune', 2)], 'earth', -10_197_000],
  ['Dragonstone', 68, 78, [one('Cosmic rune'), one('Soul rune')], 'earth', -8_096_000],
  ['Onyx', 87, 97, [one('Cosmic rune'), one('Death rune')], 'fire', -5_412_000],
  ['Ruby', 49, 59, [one('Cosmic rune'), one('Blood rune')], 'fire', 3_410_000, true],
  ['Diamond', 57, 67, [one('Cosmic rune'), one('Law rune', 2)], 'earth', -1_287_000, true],
  ['Dragonstone', 68, 78, [one('Cosmic rune'), one('Soul rune')], 'earth', -28_996_000, true],
  ['Onyx', 87, 97, [one('Cosmic rune'), one('Death rune')], 'fire', -58_542_000, true],
]

// The picture for each (only some have their own in public/icons/methods).
const ICONS = { Opal: 'opal_ring.png', Sapphire: 'sapphire.png', Emerald: 'emerald.png', Ruby: 'ruby_bolts_e_5.png', Diamond: 'diamond.png', Dragonstone: 'dragonstone.png' }

export const BOLT_METHODS = GEMS.map(([gem, level, xp, runes, element, savedGp, dragon]) => {
  const kind = dragon ? `${gem.toLowerCase()} dragon bolts` : `${gem.toLowerCase()} bolts`
  const item = dragon ? `${gem} dragon bolts` : `${gem} bolts`
  const slug = `enchant-${gem.toLowerCase()}-${dragon ? 'dragon-' : ''}bolts`
  return {
    slug,
    id: `magic-${slug}`,
    name: `Enchant ${kind}`,
    level,
    xp,
    xpPerHour: xp * CASTS_PER_HOUR,
    savedGp,
    fastest: gem === 'Onyx' && !dragon,
    icon: ICONS[gem] || 'ruby_bolts_e_5.png',
    description: `Enchant ${kind} ten at a cast, at a bank. About 5,500 casts an hour is a click on nearly every tick, which is 55,000 bolts an hour: the Grand Exchange buy limit decides how long you can keep it up, and auto-casting is much slower.`,
    recipe: {
      xpPerAction: xp,
      inputs: [one(item, 10), ...runes],
      outputs: [one(`${item} (e)`, 10)],
      note: `Ten bolts a cast, ${CASTS_PER_HOUR.toLocaleString('en-US')} casts an hour. The ${element} runes are not counted: ${STAFF[element]} covers them.`,
    },
  }
})

/** { methodId: recipe } for data/methodEconomy.js. */
export const BOLT_RECIPES = Object.fromEntries(BOLT_METHODS.map((b) => [b.id, b.recipe]))
