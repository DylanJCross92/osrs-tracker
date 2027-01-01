// Items that take a long time to get, for the item goals page. Every rate is the OSRS Wiki's, read in December 2026 from the monster's or the
// item's own page. `rate` is "1 in N" per kill (or per completion for a raid); `approx` marks a rate that is worked out from the wiki's
// figures (a raid's unique chance times the item's share of the unique table) rather than printed as one number.
//
//   id        the address-style key a saved goal keeps
//   name      the Grand Exchange name, so the price and the picture come from the item index (an untradeable item simply has no price)
//   label     what to show when it is not the name: one item that drops from two bosses is two goals with the same name, told apart by it
//   variantOf the id of the goal this is another source of (the solo version of a boss), so typed searches still find the first one
//   icon      the wiki's picture file when it is not spelled like the name (capital letters differ)
//   activity  the hiscores' name for the boss or raid, so the player's own kill count is used; null when the hiscores do not count what `rate` is per
//   unit      what `rate` is per when it is not a kill or a raid ('offering', 'permit'...), so the page asks for that count
//   challenge for a 'completion' item, its pips and words when they are not the Fight Caves'
//   source    where it drops, in words
//   rate      1 in N, or null when the wiki gives no figure that holds for everyone
//   note      what the rate depends on, shown under the odds
//   kind      'drop' (a chance each kill) or 'completion' (a challenge you beat, not a roll)

const COX_NOTE = 'About this at 30,000 raid points. More points means better odds, and the wiki counts one unique per 1% for every 8,675 points.'
const TOB_NOTE = 'Normal mode: an 11% chance of a unique each completion, shared out by the unique table. Hard mode has its own kill count and slightly better odds.'
const TOA_NOTE = 'Its odds depend on your raid level and points, and the wiki gives no single figure, so this shows your completions without a chance.'
const ARCHIVE_NOTE = 'Its odds depend on how the raid goes, and the wiki gives no single figure, so this shows your completions without a chance.'
const DOOM_NOTE = 'Its odds rise the deeper you delve, so there is no single figure and this shows your kills without a chance.'
const DT2_NOTE = 'Normal mode. The Awakened fight gives three times the chance.'
const ELDRIC_NOTE = 'Only when you loot Eldric the Ice King. The hiscores count every Royal Titans kill.'
const BRANDA_NOTE = 'Only when you loot Branda the Fire Queen. The hiscores count every Royal Titans kill.'
const PHOSANI_NOTE = "Phosani's Nightmare, the solo fight. The group Nightmare has its own rates."
const SOLO_NOTE = (multi) => `The easier, safer version of ${multi}, with lower rates (the wiki's estimate from recorded kills). ${multi} itself is 1 in 512 for the ring and 1 in 360 for the Voidwaker piece.`
const GWD = 'God Wars Dungeon'
const SKILLING = 'Skilling & minigames'

export const ITEM_GROUPS = ['Raids', GWD, 'Bosses', 'Wilderness', 'Slayer monsters', SKILLING, 'Capes']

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
  { id: 'twisted-buckler', name: 'Twisted buckler', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 430, approx: true, note: COX_NOTE },
  { id: 'dragon-hunter-crossbow', name: 'Dragon hunter crossbow', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 430, approx: true, note: COX_NOTE },
  { id: 'ancestral-hat', name: 'Ancestral hat', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 430, approx: true, note: COX_NOTE },
  { id: 'ancestral-robe-bottom', name: 'Ancestral robe bottom', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 430, approx: true, note: COX_NOTE },
  { id: 'dinhs-bulwark', name: "Dinh's bulwark", group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 580, approx: true, note: COX_NOTE },
  { id: 'kodai-insignia', name: 'Kodai insignia', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 870, approx: true, note: COX_NOTE },
  { id: 'elder-maul', name: 'Elder maul', group: 'Raids', source: 'Chambers of Xeric', activity: 'Chambers of Xeric', rate: 870, approx: true, note: COX_NOTE },
  { id: 'sanguinesti-staff', name: 'Sanguinesti staff (uncharged)', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 86, approx: true, note: TOB_NOTE },
  { id: 'justiciar-chestguard', name: 'Justiciar chestguard', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 86, approx: true, note: TOB_NOTE },
  { id: 'justiciar-legguards', name: 'Justiciar legguards', group: 'Raids', source: 'Theatre of Blood', activity: 'Theatre of Blood', rate: 86, approx: true, note: TOB_NOTE },
  { id: 'ascension-crossbows', name: 'Ascension crossbows', group: 'Raids', source: 'The Fractured Archive', activity: 'The Fractured Archive', rate: null, note: ARCHIVE_NOTE },
  { id: 'zoryas-tome', name: "Zorya's tome (uncharged)", group: 'Raids', source: 'The Fractured Archive', activity: 'The Fractured Archive', rate: null, note: ARCHIVE_NOTE },
  { id: 'rondache', name: 'Rondache', group: 'Raids', source: 'The Fractured Archive', activity: 'The Fractured Archive', rate: null, note: ARCHIVE_NOTE },
  { id: 'horn-of-bran', name: 'Horn of Bran', group: 'Raids', source: 'The Fractured Archive', activity: 'The Fractured Archive', rate: null, note: ARCHIVE_NOTE },
  { id: 'osmumtens-fang', name: "Osmumten's fang", group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
  { id: 'lightbearer', name: 'Lightbearer', group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
  { id: 'elidinis-ward', name: "Elidinis' ward", group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
  { id: 'masori-mask', name: 'Masori mask', group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
  { id: 'masori-body', name: 'Masori body', group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
  { id: 'masori-chaps', name: 'Masori chaps', group: 'Raids', source: 'Tombs of Amascut', activity: 'Tombs of Amascut', rate: null, note: TOA_NOTE },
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
  { id: 'araxyte-fang', name: 'Araxyte fang', group: 'Bosses', source: 'Araxxor', activity: 'Araxxor', rate: 600 },
  { id: 'noxious-point', name: 'Noxious point', group: 'Bosses', source: 'Araxxor', activity: 'Araxxor', rate: 200 },
  { id: 'noxious-blade', name: 'Noxious blade', group: 'Bosses', source: 'Araxxor', activity: 'Araxxor', rate: 200 },
  { id: 'noxious-pommel', name: 'Noxious pommel', group: 'Bosses', source: 'Araxxor', activity: 'Araxxor', rate: 200 },
  { id: 'hydras-claw', name: "Hydra's claw", group: 'Bosses', source: 'Alchemical Hydra', activity: 'Alchemical Hydra', rate: 1001 },
  { id: 'hydra-leather', name: 'Hydra leather', group: 'Bosses', source: 'Alchemical Hydra', activity: 'Alchemical Hydra', rate: 514 },
  { id: 'venator-shard', name: 'Venator shard', group: 'Bosses', source: 'Phantom Muspah', activity: 'Phantom Muspah', rate: 100, note: 'Five shards make the Venator bow.' },
  { id: 'granite-hammer', name: 'Granite hammer', group: 'Bosses', source: 'Grotesque Guardians', activity: 'Grotesque Guardians', rate: 375, approx: true, note: 'The wiki gives two rolls of 1 in 750 each kill, which is about 1 in 375.' },
  { id: 'black-tourmaline-core', name: 'Black tourmaline core', group: 'Bosses', source: 'Grotesque Guardians', activity: 'Grotesque Guardians', rate: 500, approx: true, note: 'The wiki gives two rolls of 1 in 1,000 each kill, which is about 1 in 500.' },
  { id: 'abyssal-dagger', name: 'Abyssal dagger', group: 'Bosses', source: 'Abyssal Sire', activity: 'Abyssal Sire', rate: 492, approx: true, note: 'Comes from an unsired: the wiki puts it at about 1 in 492 a Sire kill.' },
  { id: 'smouldering-stone', name: 'Smouldering stone', group: 'Bosses', source: 'Cerberus', activity: 'Cerberus', rate: 520 },
  { id: 'occult-necklace', name: 'Occult necklace', group: 'Bosses', source: 'Thermonuclear smoke devil', activity: 'Thermonuclear Smoke Devil', rate: 350 },
  { id: 'smoke-battlestaff', name: 'Smoke battlestaff', group: 'Bosses', source: 'Thermonuclear smoke devil', activity: 'Thermonuclear Smoke Devil', rate: 512 },
  { id: 'executioners-axe-head', name: "Executioner's axe head", group: 'Bosses', source: 'Vardorvis', activity: 'Vardorvis', rate: 1088, note: DT2_NOTE },
  { id: 'eye-of-the-duke', name: 'Eye of the duke', icon: 'Eye of the Duke.png', group: 'Bosses', source: 'Duke Sucellus', activity: 'Duke Sucellus', rate: 720, note: DT2_NOTE },
  { id: 'leviathans-lure', name: "Leviathan's lure", group: 'Bosses', source: 'The Leviathan', activity: 'The Leviathan', rate: 768, note: DT2_NOTE },
  { id: 'sirens-staff', name: "Siren's staff", group: 'Bosses', source: 'The Whisperer', activity: 'The Whisperer', rate: 512, note: DT2_NOTE },
  { id: 'ultor-vestige', name: 'Ultor vestige', group: 'Bosses', source: 'Vardorvis', activity: 'Vardorvis', rate: 1088, note: DT2_NOTE },
  { id: 'magus-vestige', name: 'Magus vestige', group: 'Bosses', source: 'Duke Sucellus', activity: 'Duke Sucellus', rate: 720, note: DT2_NOTE },
  { id: 'venator-vestige', name: 'Venator vestige', group: 'Bosses', source: 'The Leviathan', activity: 'The Leviathan', rate: 768, note: DT2_NOTE },
  { id: 'bellator-vestige', name: 'Bellator vestige', group: 'Bosses', source: 'The Whisperer', activity: 'The Whisperer', rate: 512, note: DT2_NOTE },
  { id: 'oathplate-helm', name: 'Oathplate helm', group: 'Bosses', source: 'Yama', activity: 'Yama', rate: 600 },
  { id: 'oathplate-chest', name: 'Oathplate chest', group: 'Bosses', source: 'Yama', activity: 'Yama', rate: 600 },
  { id: 'oathplate-legs', name: 'Oathplate legs', group: 'Bosses', source: 'Yama', activity: 'Yama', rate: 600 },
  { id: 'soulflame-horn', name: 'Soulflame horn', group: 'Bosses', source: 'Yama', activity: 'Yama', rate: 300 },
  { id: 'deadeye-prayer-scroll', name: 'Deadeye prayer scroll', group: 'Bosses', source: 'The Royal Titans (Eldric)', activity: 'The Royal Titans', rate: 75, note: ELDRIC_NOTE },
  { id: 'ice-element-staff-crown', name: 'Ice element staff crown', group: 'Bosses', source: 'The Royal Titans (Eldric)', activity: 'The Royal Titans', rate: 75, note: ELDRIC_NOTE },
  { id: 'mystic-vigour-prayer-scroll', name: 'Mystic vigour prayer scroll', group: 'Bosses', source: 'The Royal Titans (Branda)', activity: 'The Royal Titans', rate: 75, note: BRANDA_NOTE },
  { id: 'fire-element-staff-crown', name: 'Fire element staff crown', group: 'Bosses', source: 'The Royal Titans (Branda)', activity: 'The Royal Titans', rate: 75, note: BRANDA_NOTE },
  { id: 'dragon-hunter-wand', name: 'Dragon hunter wand', group: 'Bosses', source: 'The Hueycoatl', activity: 'The Hueycoatl', rate: 105 },
  { id: 'tome-of-earth', name: 'Tome of earth (empty)', icon: 'Tome of Earth (empty).png', group: 'Bosses', source: 'The Hueycoatl', activity: 'The Hueycoatl', rate: 90 },
  { id: 'glacial-temotli', name: 'Glacial temotli', group: 'Bosses', source: 'Amoxliatl', activity: 'Amoxliatl', rate: 100 },
  { id: 'inquisitors-mace', name: "Inquisitor's mace", group: 'Bosses', source: "Phosani's Nightmare", activity: "Phosani's Nightmare", rate: 1129, approx: true, note: PHOSANI_NOTE },
  { id: 'nightmare-staff', name: 'Nightmare staff', group: 'Bosses', source: "Phosani's Nightmare", activity: "Phosani's Nightmare", rate: 507, approx: true, note: PHOSANI_NOTE },
  { id: 'volatile-orb', name: 'Volatile orb', group: 'Bosses', source: "Phosani's Nightmare", activity: "Phosani's Nightmare", rate: 1600, note: PHOSANI_NOTE },
  { id: 'eldritch-orb', name: 'Eldritch orb', group: 'Bosses', source: "Phosani's Nightmare", activity: "Phosani's Nightmare", rate: 1600, note: PHOSANI_NOTE },
  { id: 'harmonised-orb', name: 'Harmonised orb', group: 'Bosses', source: "Phosani's Nightmare", activity: "Phosani's Nightmare", rate: 1600, note: PHOSANI_NOTE },
  { id: 'enhanced-crystal-weapon-seed', name: 'Enhanced crystal weapon seed', group: 'Bosses', source: 'The Corrupted Gauntlet', activity: 'The Corrupted Gauntlet', rate: 400, note: 'The normal Gauntlet gives it 1 in 2,000.' },
  { id: 'crystal-armour-seed', name: 'Crystal armour seed', group: 'Bosses', source: 'The Corrupted Gauntlet', activity: 'The Corrupted Gauntlet', rate: 50, note: 'The normal Gauntlet gives it 1 in 120.' },
  { id: 'elder-venator-fang', name: 'Elder venator fang', group: 'Bosses', source: 'Maggot King', activity: 'Maggot King', rate: 340 },
  { id: 'crimson-kisten', name: 'Crimson kisten', group: 'Bosses', source: 'Maggot King', activity: 'Maggot King', rate: 520 },
  { id: 'hallowfell', name: 'Hallowfell', group: 'Bosses', source: 'Mad Angel', activity: 'Mad Angel', rate: 127 },
  { id: 'eye-of-ayak', name: 'Eye of ayak (uncharged)', icon: 'Eye of Ayak (uncharged).png', group: 'Bosses', source: 'Doom of Mokhaiotl', activity: 'Doom of Mokhaiotl', rate: null, note: DOOM_NOTE },
  { id: 'avernic-treads', name: 'Avernic treads', group: 'Bosses', source: 'Doom of Mokhaiotl', activity: 'Doom of Mokhaiotl', rate: null, note: DOOM_NOTE },
  { id: 'mokhaiotl-cloth', name: 'Mokhaiotl cloth', group: 'Bosses', source: 'Doom of Mokhaiotl', activity: 'Doom of Mokhaiotl', rate: null, note: DOOM_NOTE },

  // --- the Wilderness ---
  { id: 'tyrannical-ring', name: 'Tyrannical ring', group: 'Wilderness', source: 'Callisto', activity: 'Callisto', rate: 512 },
  { id: 'treasonous-ring', name: 'Treasonous ring', group: 'Wilderness', source: 'Venenatis', activity: 'Venenatis', rate: 512 },
  { id: 'ring-of-the-gods', name: 'Ring of the gods', group: 'Wilderness', source: "Vet'ion", activity: "Vet'ion", rate: 512 },
  { id: 'voidwaker-hilt', name: 'Voidwaker hilt', group: 'Wilderness', source: 'Callisto', activity: 'Callisto', rate: 360 },
  { id: 'voidwaker-blade', name: 'Voidwaker blade', group: 'Wilderness', source: "Vet'ion", activity: "Vet'ion", rate: 360 },
  { id: 'voidwaker-gem', name: 'Voidwaker gem', group: 'Wilderness', source: 'Venenatis', activity: 'Venenatis', rate: 360 },
  // The solo versions of those three: the same rings and Voidwaker pieces, at lower rates, with their own kill counts on the hiscores.
  { id: 'tyrannical-ring-artio', name: 'Tyrannical ring', label: 'Tyrannical ring (Artio)', variantOf: 'tyrannical-ring', group: 'Wilderness', source: 'Artio', activity: 'Artio', rate: 716, approx: true, note: SOLO_NOTE('Callisto') },
  { id: 'voidwaker-hilt-artio', name: 'Voidwaker hilt', label: 'Voidwaker hilt (Artio)', variantOf: 'voidwaker-hilt', group: 'Wilderness', source: 'Artio', activity: 'Artio', rate: 912, approx: true, note: SOLO_NOTE('Callisto') },
  { id: 'treasonous-ring-spindel', name: 'Treasonous ring', label: 'Treasonous ring (Spindel)', variantOf: 'treasonous-ring', group: 'Wilderness', source: 'Spindel', activity: 'Spindel', rate: 716, approx: true, note: SOLO_NOTE('Venenatis') },
  { id: 'voidwaker-gem-spindel', name: 'Voidwaker gem', label: 'Voidwaker gem (Spindel)', variantOf: 'voidwaker-gem', group: 'Wilderness', source: 'Spindel', activity: 'Spindel', rate: 912, approx: true, note: SOLO_NOTE('Venenatis') },
  { id: 'ring-of-the-gods-calvarion', name: 'Ring of the gods', label: "Ring of the gods (Calvar'ion)", variantOf: 'ring-of-the-gods', group: 'Wilderness', source: "Calvar'ion", activity: "Calvar'ion", rate: 716, approx: true, note: SOLO_NOTE("Vet'ion") },
  { id: 'voidwaker-blade-calvarion', name: 'Voidwaker blade', label: "Voidwaker blade (Calvar'ion)", variantOf: 'voidwaker-blade', group: 'Wilderness', source: "Calvar'ion", activity: "Calvar'ion", rate: 912, approx: true, note: SOLO_NOTE("Vet'ion") },
  { id: 'dragon-pickaxe', name: 'Dragon pickaxe', group: 'Wilderness', source: 'Chaos Elemental', activity: 'Chaos Elemental', rate: 256, note: 'Other bosses drop it too, at other rates. This counts Chaos Elemental kills.' },

  // --- ordinary monsters: the hiscores do not count these, so the kills are typed in ---
  { id: 'abyssal-whip', name: 'Abyssal whip', group: 'Slayer monsters', source: 'Abyssal demons', activity: null, rate: 512 },
  { id: 'dragon-warhammer', name: 'Dragon warhammer', group: 'Slayer monsters', source: 'Lizardman shamans', activity: null, rate: 3000 },
  { id: 'zenyte-shard', name: 'Zenyte shard', group: 'Slayer monsters', source: 'Demonic gorillas', activity: null, rate: 300, note: 'A tortured gorilla drops one 1 in 3,000.' },
  { id: 'dragon-boots', name: 'Dragon boots', group: 'Slayer monsters', source: 'Spiritual mages', activity: null, rate: 128 },
  { id: 'tormented-synapse', name: 'Tormented synapse', group: 'Slayer monsters', source: 'Tormented demons', activity: null, rate: 500 },
  { id: 'burning-claw', name: 'Burning claw', group: 'Slayer monsters', source: 'Tormented demons', activity: null, rate: 501, approx: true, note: 'Two claws make the burning claws.' },
  { id: 'black-mask', name: 'Black mask (10)', icon: 'Black mask.png', group: 'Slayer monsters', source: 'Cave horrors', activity: null, rate: 512 },
  { id: 'dark-bow', name: 'Dark bow', group: 'Slayer monsters', source: 'Dark beasts', activity: null, rate: 512 },
  { id: 'basilisk-jaw', name: 'Basilisk jaw', group: 'Slayer monsters', source: 'Basilisk knights', activity: null, rate: 1000, note: 'On a basilisk Slayer task. Off task it is 1 in 5,000.' },
  { id: 'leaf-bladed-battleaxe', name: 'Leaf-bladed battleaxe', group: 'Slayer monsters', source: 'Kurasks', activity: null, rate: 1026 },

  // --- skilling and minigames: a chance each reward, counted in the thing you open; most have no hiscore, so the count is typed in ---
  { id: 'fletching-knife', name: 'Fletching knife', group: SKILLING, source: 'Vale Totems offerings', activity: null, rate: 333, note: 'Or buy it for 350 Vale research points.', unit: 'offering' },
  { id: 'bow-string-spool', name: 'Bow string spool', group: SKILLING, source: 'Vale Totems offerings', activity: null, rate: 200, note: 'Or buy it for 250 Vale research points.', unit: 'offering' },
  { id: 'greenman-mask', name: 'Greenman mask', group: SKILLING, source: 'Vale Totems offerings', activity: null, rate: 500, note: 'Or buy it for 500 Vale research points.', unit: 'offering' },
  { id: 'ring-of-endurance', name: 'Ring of endurance (uncharged)', group: SKILLING, source: 'Hallowed Sepulchre', activity: null, rate: 200, note: 'From the Grand Hallowed Coffin on the last floor.', unit: 'coffin' },
  { id: 'crystal-tool-seed', name: 'Crystal tool seed', group: SKILLING, source: 'Zalcano', activity: 'Zalcano', rate: 205, approx: true },
  { id: 'fish-barrel', name: 'Fish barrel', group: SKILLING, source: 'Tempoross reward pool', activity: null, rate: 400, note: 'Or buy it for 6,000 spirit flakes.', unit: 'permit' },
  { id: 'tackle-box', name: 'Tackle box', group: SKILLING, source: 'Tempoross reward pool', activity: null, rate: 400, note: 'Or buy it for 6,000 spirit flakes.', unit: 'permit' },
  { id: 'tome-of-water', name: 'Tome of water (empty)', icon: 'Tome of Water (empty).png', group: SKILLING, source: 'Tempoross reward pool', activity: null, rate: 1600, unit: 'permit' },
  { id: 'tome-of-fire', name: 'Tome of fire (empty)', icon: 'Tome of Fire (empty).png', group: SKILLING, source: 'Wintertodt reward cart', activity: null, rate: 1000, unit: 'reward roll' },
  { id: 'abyssal-lantern', name: 'Abyssal lantern', group: SKILLING, source: 'Guardians of the Rift rewards', activity: null, rate: 700, note: 'Or buy it for 1,500 abyssal pearls.', unit: 'reward roll' },
  { id: 'bottomless-compost-bucket', name: 'Bottomless compost bucket', group: SKILLING, source: 'Hespori', activity: 'Hespori', rate: 35 },

  // --- earned by beating a challenge, nothing is rolled ---
  { id: 'fire-cape', name: 'Fire cape', group: 'Capes', source: 'TzTok-Jad', activity: 'TzTok-Jad', rate: null, kind: 'completion', note: 'Dropped every time you beat Jad.' },
  { id: 'infernal-cape', name: 'Infernal cape', group: 'Capes', source: 'TzKal-Zuk', activity: 'TzKal-Zuk', rate: null, kind: 'completion', note: 'Dropped every time you beat Zuk.' },
  { id: 'dizanas-quiver', name: "Dizana's quiver (uncharged)", group: 'Capes', source: 'Sol Heredit', activity: 'Sol Heredit', rate: null, note: 'Earned by beating the last wave of the Fortis Colosseum.', kind: 'completion', challenge: { level: 5, label: 'Endgame challenge', hint: 'Earned by finishing the Fortis Colosseum, not a drop.' } },
]

const BY_ID = new Map(ITEM_GOALS.map((i) => [i.id, i]))
export const itemGoalById = (id) => BY_ID.get(id) || null
