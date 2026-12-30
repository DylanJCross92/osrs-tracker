// Guards the level a training method is offered at, so the planner never recommends a method before the player can actually use it.
//
// Why it exists: "Sharks (Fishing Guild)" was stored at level 50 with only "Fishing Guild access" as its need. That phrase turns into the
// guild's own entry level (68), and the real level for sharks (76) was written nowhere, so the planner offered it from level 50 and showed
// a met-looking "68 Fishing". Two hand-typed numbers (the method's level and its text) disagreed and nothing compared them.
import { describe, expect, it } from 'vitest'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { parseRequirementText } from '@/data/methodRequirements'

// The level the OSRS Wiki gives for the thing each method is about (checked 2026-12-23 against the wiki's training guides and item pages).
// A method may start LATER than this (we sometimes begin a method where it becomes worthwhile, e.g. glassblowing orbs at 46), never earlier.
const WIKI_LEVEL = {
  'fishing-fly': 20, 'fishing-lobster': 40, 'fishing-barbarian': 48, 'fishing-sharks': 76, 'fishing-tempoross': 35, 'fishing-monkfish': 62,
  'fishing-karambwan': 65, 'fishing-barbarian-3t': 58, 'fishing-harpoon-2t': 50, 'fishing-leechfin': 78, 'fishing-infernal-eel': 80,
  'fishing-minnows': 82, 'fishing-anglerfish': 82, 'fishing-dark-crabs': 85, 'fishing-sacred-eel': 87, 'fishing-drift-net': 47,
  'cooking-karambwan': 30, 'cooking-swordfish': 40, 'cooking-monkfish': 62, 'cooking-wines': 35, 'cooking-sharks': 80, 'cooking-anglerfish': 84,
  'cooking-manta': 91, 'cooking-pizza': 35,
  'firemaking-wintertodt': 50, 'firemaking-burn-30': 15, 'firemaking-burn-45': 45, 'firemaking-burn-75': 75, 'firemaking-burn-90': 90,
  'mining-motherlode': 30, 'mining-gems': 40, 'mining-calcified': 41, 'mining-blast': 43, 'mining-granite-3t': 45, 'mining-rubium': 48,
  'mining-volcanic': 50, 'mining-guild-iron': 60, 'mining-zalcano': 70, 'mining-shale': 78, 'mining-amethyst': 92,
  'smithing-cannonballs': 35, 'smithing-blast-gold': 40, 'smithing-mithril-platebodies': 68, 'smithing-adamant-platebodies': 88, 'smithing-blast-runite': 85,
  'crafting-jade-jewellery': 13, 'crafting-topaz-jewellery': 16, 'crafting-emerald-cut': 27, 'crafting-ruby-cut': 34, 'crafting-diamond-cut': 43,
  'crafting-dragonstone-cut': 55, 'crafting-battlestaves': 54, 'crafting-dhide': 63, 'crafting-blue-dhide': 71, 'crafting-red-dhide': 77,
  'crafting-amethyst': 83, 'crafting-black-dhide': 84, 'crafting-light-orbs': 87,
  'fletching-mithril-arrows': 45, 'fletching-adamant-arrows': 60, 'fletching-rune-arrows': 75, 'fletching-dragon-arrows': 90, 'fletching-vale-totems': 20,
  'fletching-ascension-bolts': 86, 'fletching-redwood-shields': 92,
  'woodcutting-oak': 15, 'woodcutting-willow': 30, 'woodcutting-teak': 35, 'woodcutting-maple': 45, 'woodcutting-arctic-pine': 54, 'woodcutting-mahogany': 50,
  'woodcutting-yew': 60, 'woodcutting-blisterwood': 62, 'woodcutting-sulliuscep': 65, 'woodcutting-camphor': 66, 'woodcutting-magic': 75,
  'woodcutting-bloodwood': 77, 'woodcutting-ironwood': 80, 'woodcutting-redwood': 90, 'woodcutting-rosewood': 92,
  'hunter-weasels': 9, 'hunter-ruby-harvest': 15, 'hunter-red-crabs': 21, 'hunter-jerboas': 39, 'hunter-falconry': 43, 'hunter-salamanders': 47,
  'hunter-razorbacks': 49, 'hunter-red-salamanders': 59, 'hunter-black-salamanders': 67, 'hunter-red-chins': 63, 'hunter-carnivorous-chins': 63,
  'hunter-black-chins': 73, 'hunter-maniacal-monkeys': 60, 'hunter-rainbow-crabs': 77, 'hunter-herbiboar': 80, 'hunter-drift-nets': 44,
  'thieving-bakery': 5, 'thieving-hosidius-stalls': 25, 'thieving-master-farmers': 38, 'thieving-blackjack': 45, 'thieving-artefacts': 49,
  'thieving-knights': 55, 'thieving-dorgesh-chests': 78, 'thieving-vyres': 82, 'thieving-rogues-castle': 84, 'thieving-elves': 85,
  'agility-draynor': 1, 'agility-al-kharid': 20, 'agility-varrock': 30, 'agility-pyramid': 30, 'agility-canifis': 40, 'agility-shayzien': 45,
  'agility-ape-atoll': 48, 'agility-falador': 50, 'agility-colossal-wyrm': 50, 'agility-sepulchre': 52, 'agility-wilderness': 52, 'agility-seers': 60,
  'agility-werewolf': 60, 'agility-prison-of-raun': 65, 'agility-sepulchre-3': 72, 'agility-colossal-wyrm-adv': 62, 'agility-pollnivneach': 70,
  'agility-prifddinas': 75, 'agility-sepulchre-4': 77, 'agility-rellekka': 80, 'agility-sepulchre-5': 87, 'agility-ardougne': 90,
  'runecraft-lava': 23, 'runecraft-gotr': 27, 'runecraft-nature': 44, 'runecraft-cosmic-double': 59, 'runecraft-blood': 77, 'runecraft-astral-double': 82,
  'runecraft-soul': 90, 'runecraft-aether': 90, 'runecraft-nature-double': 91, 'runecraft-law-double': 95, 'runecraft-wrath': 95,
  'herblore-tar': 19, 'herblore-prayer-pots': 38, 'herblore-unf-finish': 45, 'herblore-irit-tar': 55, 'herblore-super-restore': 63, 'herblore-antifire': 69,
  'herblore-ranging': 72, 'herblore-magic-pots': 76, 'herblore-sara-brew': 81, 'herblore-menaphite': 88, 'herblore-armadyl-brew': 89, 'herblore-super-combat': 90,
  'construction-oak-larders': 33, 'construction-mahogany-novice': 20, 'construction-mahogany-adept': 50, 'construction-mahogany-tables': 52,
  'construction-teak-benches': 66, 'construction-mahogany-homes': 70, 'construction-oak-doors': 74, 'construction-gnome-benches': 77,
  'magic-enchant-jewellery-1': 7, 'magic-enchant-opal-bolts': 4, 'magic-enchant-ruby-bolts': 49, 'magic-enchant-diamond-bolts': 57, 'magic-enchant-dragonstone-bolts': 68, 'magic-enchant-onyx-bolts': 87, 'magic-low-alch': 21, 'magic-camelot-tele': 45, 'magic-alch': 55, 'magic-grand-library': 20,
  'magic-burst': 70, 'magic-plank-make': 86, 'magic-superglass': 77, 'magic-tan-leather': 78, 'magic-bake-pie': 65, 'magic-string-jewellery': 80,
  'magic-cure-me': 71, 'magic-barrage': 94, 'prayer-libation': 30, 'prayer-superior': 70,
  'sailing-salvage-small': 15, 'sailing-salvage-fisherman': 26, 'sailing-trials-tempor': 30, 'sailing-salvage-barracuda': 35, 'sailing-courier-summer-shore': 45,
  'sailing-salvage-large': 53, 'sailing-trials-jubbly': 55, 'sailing-courier-rellekka': 62, 'sailing-salvage-pirate': 64, 'sailing-courier-prifddinas': 70,
  'sailing-trials': 72, 'sailing-salvage-mercenary': 73, 'sailing-courier-lunar': 76, 'sailing-salvage-fremennik': 80, 'sailing-salvage-merchant': 87,
}

describe('training method levels', () => {
  const byId = new Map(TRAINING_METHODS.map((m) => [m.id, m]))

  it('every checked id is a real method', () => {
    expect(Object.keys(WIKI_LEVEL).filter((id) => !byId.has(id))).toEqual([])
  })

  it('never offers a method below the level the wiki gives for it', () => {
    const early = Object.entries(WIKI_LEVEL).filter(([id, lvl]) => byId.get(id).minLevel < lvl).map(([id, lvl]) => `${id}: offered at ${byId.get(id).minLevel}, wiki says ${lvl}`)
    expect(early).toEqual([])
  })

  it('never offers a method below a level in its own skill that its needs ask for', () => {
    // Parsed without the method's own level so a level the text asks for (including a guild that only wants a level) cannot be hidden by a low minLevel.
    const early = TRAINING_METHODS.flatMap((m) => parseRequirementText(m.requirements, '', 0)
      .filter((r) => r.kind === 'skill' && r.skill === m.skill && r.level > m.minLevel)
      .map((r) => `${m.id}: offered at ${m.minLevel} but needs ${r.level} ${r.skill}`))
    expect(early).toEqual([])
  })
})
