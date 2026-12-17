// Items that take a long time to get, for the item goals page. Every rate is the OSRS Wiki's, read in December 2026 from the monster's or the
// item's own page. `rate` is "1 in N" per kill (or per completion for a raid); `approx` marks a rate that is worked out from the wiki's
// figures (a raid's unique chance times the item's share of the unique table) rather than printed as one number.
//
//   id        the address-style key a saved goal keeps
//   name      the Grand Exchange name, so the price and the picture come from the item index (an untradeable item simply has no price)
//   icon      the wiki's picture file when it is not spelled like the name (capital letters differ)
//   activity  the hiscores' name for the boss or raid, so the player's own kill count is used; null when the hiscores do not list the monster
//   source    where it drops, in words
//   rate      1 in N, or null when the wiki gives no figure that holds for everyone
//   note      what the rate depends on, shown under the odds
//   kind      'drop' (a chance each kill) or 'completion' (a challenge you beat, not a roll)

const COX_NOTE = 'About this at 30,000 raid points. More points means better odds, and the wiki counts one unique per 1% for every 8,675 points.'
const TOB_NOTE = 'Normal mode: an 11% chance of a unique each completion, shared out by the unique table. Hard mode has its own kill count and slightly better odds.'
const GWD = 'God Wars Dungeon'

export const ITEM_GROUPS = ['Raids', GWD, 'Bosses', 'Wilderness', 'Slayer monsters', 'Capes']

export const ITEM_GOALS = [
  // --- raids ---
  { id: 'twisted-bow', name: 'Twisted bow', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 870, approx: true, note: COX_NOTE },
  { id: 'dragon-claws', name: 'Dragon claws', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 580, approx: true, note: COX_NOTE },
  { id: 'ancestral-robe-top', name: 'Ancestral robe top', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 430, approx: true, note: COX_NOTE },
  { id: 'dexterous-prayer-scroll', name: 'Dexterous prayer scroll', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 124, approx: true, note: COX_NOTE },
  { id: 'arcane-prayer-scroll', name: 'Arcane prayer scroll', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 124, approx: true, note: COX_NOTE },
  { id: 'scythe-of-vitur', name: 'Scythe of vitur (uncharged)', icon: 'Scythe of Vitur (uncharged).png', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 173, approx: true, note: TOB_NOTE },
  { id: 'ghrazi-rapier', name: 'Ghrazi rapier', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 86, approx: true, note: TOB_NOTE },
  { id: 'justiciar-faceguard', name: 'Justiciar faceguard', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 86, approx: true, note: TOB_NOTE },
  { id: 'avernic-defender-hilt', name: 'Avernic defender hilt', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 22, approx: true, note: TOB_NOTE },
  { id: 'tumekens-shadow', name: "Tumeken's shadow (uncharged)", group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: 'Its odds depend on your raid level and points, and the wiki gives no single figure, so this shows your completions without a chance.' },

  // --- God Wars Dungeon ---
  { id: 'bandos-chestplate', name: 'Bandos chestplate', group: GWD, source: 'General Graardor', activity: 'General Graardor', rate: 381 },
  { id: 'bandos-tassets', name: 'Bandos tassets', group: GWD, source: 'General Graardor', activity: 'General Graardor', rate: 381 },
  { id: 'bandos-boots', name: 'Bandos boots', group: GWD, source: 'General Graardor', activity: 'General Graardor', rate: 381 },
  { id: 'bandos-hilt', name: 'Bandos hilt', group: GWD, source: 'General Graardor', activity: 'General Graardor', rate: 508 },
  { id: 'armadyl-crossbow', name: 'Armadyl crossbow', group: GWD, source: 'Commander Zilyana', activity: 'Commander Zilyana', rate: 508 },
  { id: 'saradomin-sword', name: 'Saradomin sword', group: GWD, source: 'Commander Zilyana', activity: 'Commander Zilyana', rate: 127 },
  { id: 'saradomins-light', name: "Saradomin's light", group: GWD, source: 'Commander Zilyana', activity: 'Commander Zilyana', rate: 254 },
  { id: 'saradomin-hilt', name: 'Saradomin hilt', group: GWD, source: 'Commander Zilyana', activity: 'Commander Zilyana', rate: 508 },
  { id: 'armadyl-helmet', name: 'Armadyl helmet', group: GWD, source: "Kree'arra", activity: "Kree'Arra", rate: 381 },
  { id: 'armadyl-chestplate', name: 'Armadyl chestplate', group: GWD, source: "Kree'arra", activity: "Kree'Arra", rate: 381 },
  { id: 'armadyl-chainskirt', name: 'Armadyl chainskirt', group: GWD, source: "Kree'arra", activity: "Kree'Arra", rate: 381 },
  { id: 'armadyl-hilt', name: 'Armadyl hilt', group: GWD, source: "Kree'arra", activity: "Kree'Arra", rate: 508 },
  { id: 'zamorakian-spear', name: 'Zamorakian spear', group: GWD, source: "K'ril Tsutsaroth", activity: "K'ril Tsutsaroth", rate: 127 },
  { id: 'staff-of-the-dead', name: 'Staff of the dead', icon: 'Staff of the Dead.png', group: GWD, source: "K'ril Tsutsaroth", activity: "K'ril Tsutsaroth", rate: 508 },
  { id: 'zamorak-hilt', name: 'Zamorak hilt', group: GWD, source: "K'ril Tsutsaroth", activity: "K'ril Tsutsaroth", rate: 508 },

  // --- bosses ---
  { id: 'tanzanite-fang', name: 'Tanzanite fang', group: 'Bosses', source: 'Zulrah', activity: 'Zulrah', rate: 512, note: 'Zulrah rolls twice a kill, and the wiki gives about 1 in 512 a kill for each of its uniques.' },
  { id: 'magic-fang', name: 'Magic fang', group: 'Bosses', source: 'Zulrah', activity: 'Zulrah', rate: 512, note: 'Zulrah rolls twice a kill, and the wiki gives about 1 in 512 a kill for each of its uniques.' },
  { id: 'serpentine-visage', name: 'Serpentine visage', group: 'Bosses', source: 'Zulrah', activity: 'Zulrah', rate: 512, note: 'Zulrah rolls twice a kill, and the wiki gives about 1 in 512 a kill for each of its uniques.' },
  { id: 'dragonbone-necklace', name: 'Dragonbone necklace', group: 'Bosses', source: 'Vorkath', activity: 'Vorkath', rate: 1000 },
  { id: 'skeletal-visage', name: 'Skeletal visage', group: 'Bosses', source: 'Vorkath', activity: 'Vorkath', rate: 5000 },
  { id: 'primordial-crystal', name: 'Primordial crystal', group: 'Bosses', source: 'Cerberus', activity: 'Cerberus', rate: 520 },
  { id: 'pegasian-crystal', name: 'Pegasian crystal', group: 'Bosses', source: 'Cerberus', activity: 'Cerberus', rate: 520 },
  { id: 'eternal-crystal', name: 'Eternal crystal', group: 'Bosses', source: 'Cerberus', activity: 'Cerberus', rate: 520 },
  { id: 'spectral-sigil', name: 'Spectral sigil', group: 'Bosses', source: 'Corporeal Beast', activity: 'Corporeal Beast', rate: 1365, approx: true },
  { id: 'arcane-sigil', name: 'Arcane sigil', group: 'Bosses', source: 'Corporeal Beast', activity: 'Corporeal Beast', rate: 1365, approx: true },
  { id: 'elysian-sigil', name: 'Elysian sigil', group: 'Bosses', source: 'Corporeal Beast', activity: 'Corporeal Beast', rate: 4095, approx: true },
  { id: 'trident-of-the-seas', name: 'Trident of the seas (full)', icon: 'Trident of the seas (full) v2.png', group: 'Bosses', source: 'Kraken', activity: 'Kraken', rate: 512 },
  { id: 'kraken-tentacle', name: 'Kraken tentacle', group: 'Bosses', source: 'Kraken', activity: 'Kraken', rate: 400 },
  { id: 'nihil-horn', name: 'Nihil horn', group: 'Bosses', source: 'Nex', activity: 'Nex', rate: 258 },
  { id: 'zaryte-vambraces', name: 'Zaryte vambraces', group: 'Bosses', source: 'Nex', activity: 'Nex', rate: 172 },
  { id: 'ancient-hilt', name: 'Ancient hilt', group: 'Bosses', source: 'Nex', activity: 'Nex', rate: 516 },
  { id: 'berserker-ring', name: 'Berserker ring', group: 'Bosses', source: 'Dagannoth Rex', activity: 'Dagannoth Rex', rate: 128 },
  { id: 'seers-ring', name: 'Seers ring', group: 'Bosses', source: 'Dagannoth Prime', activity: 'Dagannoth Prime', rate: 128 },
  { id: 'archers-ring', name: 'Archers ring', group: 'Bosses', source: 'Dagannoth Supreme', activity: 'Dagannoth Supreme', rate: 128 },
  { id: 'sarachnis-cudgel', name: 'Sarachnis cudgel', group: 'Bosses', source: 'Sarachnis', activity: 'Sarachnis', rate: 384 },
  { id: 'dragon-chainbody', name: 'Dragon chainbody', group: 'Bosses', source: 'Kalphite Queen', activity: 'Kalphite Queen', rate: 128 },

  // --- the Wilderness ---
  { id: 'tyrannical-ring', name: 'Tyrannical ring', group: 'Wilderness', source: 'Callisto', activity: 'Callisto', rate: 512 },
  { id: 'treasonous-ring', name: 'Treasonous ring', group: 'Wilderness', source: 'Venenatis', activity: 'Venenatis', rate: 512 },
  { id: 'ring-of-the-gods', name: 'Ring of the gods', group: 'Wilderness', source: "Vet'ion", activity: "Vet'ion", rate: 512 },

  // --- ordinary monsters: the hiscores do not count these, so the kills are typed in ---
  { id: 'abyssal-whip', name: 'Abyssal whip', group: 'Slayer monsters', source: 'Abyssal demons', activity: null, rate: 512 },
  { id: 'dragon-warhammer', name: 'Dragon warhammer', group: 'Slayer monsters', source: 'Lizardman shamans', activity: null, rate: 3000 },
  { id: 'zenyte-shard', name: 'Zenyte shard', group: 'Slayer monsters', source: 'Demonic gorillas', activity: null, rate: 300, note: 'A tortured gorilla drops one 1 in 3,000.' },

  // --- the two capes: beat the challenge, nothing is rolled ---
  { id: 'fire-cape', name: 'Fire cape', group: 'Capes', source: 'TzTok-Jad', activity: 'TzTok-Jad', rate: null, kind: 'completion', note: 'Dropped every time you beat Jad.' },
  { id: 'infernal-cape', name: 'Infernal cape', group: 'Capes', source: 'TzKal-Zuk', activity: 'TzKal-Zuk', rate: null, kind: 'completion', note: 'Dropped every time you beat Zuk.' },
]

const BY_ID = new Map(ITEM_GOALS.map((i) => [i.id, i]))
export const itemGoalById = (id) => BY_ID.get(id) || null
