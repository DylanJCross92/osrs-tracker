// Where to train each method: the best places first, with a short note on why (a bank close by, how many spawns, what it needs).
//
// Read off the OSRS Wiki's training guides and the pages of the places themselves (checked 30 Nov 2026), and only where the wiki says it: a method
// with nothing here simply shows no places. Some notes were read from a summary of a long wiki page rather than its exact words; where that was so
// the note is kept to the place and what it needs. Each entry is "Place: note ; Place: note" (best first, at most four), parsed below.
//
// Strength and Defence use the Attack entries (the same monsters), see locationsFor().
const RAW = {
  // --- Woodcutting
  'woodcutting-early': 'Almost anywhere: regular trees grow near most banks; the World Map shows groups close to one',
  'woodcutting-oak': "South of Seers' Village bank: many trees, close to the bank ; Outside the Castle Wars lobby: many trees, close to a bank ; Tree Gnome Stronghold: several trees, fairly close to a bank ; Hosidius: a few tiles from a deposit box",
  'woodcutting-achey': 'Feldip Hills and near Castle Wars: no bank close by',
  'woodcutting-willow': 'Woodcutting Guild pond: 7 trees, a deposit box and a level boost ; South of Draynor Village bank: 5 trees; dark wizards are aggressive ; West of the Crafting Guild balloon: 8 trees, a bank chest in the guild ; North-west of Seers\' Village bank: 6 trees',
  'woodcutting-teak': 'Fossil Island hardwood patches: bank very close, 70 Agility shortcut ; South-west of Castle Wars: 1 tree ; South-east of the Ruins of Uzer: 3 trees ; South-east side of Ape Atoll: teak trees',
  'woodcutting-teak-2t': 'Ape Atoll: birds lure aggression; jungle spiders poison, so bring antipoison ; Isle of Souls: birds, northern teaks ; Prifddinas: rabbits, gives crystal shards',
  'woodcutting-teak-15t': 'Fossil Island hardwood patches: planted teaks, 1 in 8 fell chance, no depletion timer',
  'woodcutting-maple': 'Woodcutting Guild: 13 trees, +7 boost, a bank chest ; Near Seers\' Village bank: 7 trees ; In front of Watson\'s house: 12 trees, Hosidius bank chest close ; Outside Mistrock bank: 3 or more trees, deposit box 2 steps away',
  'woodcutting-arctic-pine': 'Neitiznot, by the yaks: no bank close by',
  'woodcutting-mahogany': 'Hardwood Grove: 4 trees; needs trading sticks ; Fossil Island hardwood patches: 1 to 3 trees, bank chest at the museum camp if built ; North of the Farming Guild: 2 trees, Lovakengj station or the guild bank chest ; North-east Prifddinas: 3 trees, sawmill close',
  'woodcutting-yew': 'Woodcutting Guild: 9 trees, +7 boost, a bank chest ; South of the Seers\' flax field: 8 trees, Catherby bank to the east ; Behind Varrock Palace: 3 trees, Grand Exchange close ; South of Edgeville bank: 2 trees, near Edgeville Dungeon',
  'woodcutting-blisterwood': 'Darkmeyer (after part of Sins of the Father): bank close; the tree never depletes',
  'woodcutting-sulliuscep': 'Tar Swamp, Fossil Island: needs Bone Voyage; world 321 is set aside for it',
  'woodcutting-camphor': 'Sacred Grove: 8 trees, a deposit box and an altar; after The Red Reef ; West of The Summer Shore: 3 trees, close to a bank ; North-west of Cape Conch: 3 trees',
  'woodcutting-magic': 'Woodcutting Guild: 8 trees, level boost, a bank chest ; Hosidius, north of the Xeric\'s Glade teleport: 2 trees, two banks ; Myths\' Guild (after Dragon Slayer II): 4 trees, bank chest close ; Arceuus, east of the bank: 4 trees',
  'woodcutting-bloodwood': 'Vampyrium, Apsul Hunting Ground spot: 3 trees, a bucket dealer ; Vampyrium, Ruined Village spot: 3 trees, a bucket dealer; after Blood Moon Rises',
  'woodcutting-ironwood': 'Sunbleak Island: 14 trees; needs 72 Sailing ; Fossil Island, from ironwood saplings (80 Farming): a longer trip to a bank',
  'woodcutting-redwood': 'Woodcutting Guild: 2 trees, up the ladders west of the magic trees ; Farming Guild: 1 tree (90 Farming), near a deposit box',
  'woodcutting-rosewood': 'Drumstick Isle: needs 79 Sailing; no bank on the island ; Fossil Island, farmed rosewood (92 Farming): closer to a bank',
  // --- Fishing
  'fishing-fly': 'Prifddinas, south-east of the southern gate: static spots; needs part of Regicide ; Shilo Village: best if banking fish; needs Shilo Village ; Nemus Retreat: bank next to the spots once you have 24 Agility ; Barbarian Village: a permanent fire to cook and drop',
  'fishing-fly-3t': 'Prifddinas, south-east of the southern gate: static spots ; Shilo Village: best for banking; needs Shilo Village ; Nemus Retreat: bank next to the spots once you have 24 Agility ; Lunch by the Lancalliums: a teleport beside the spots; needs Depths of Despair',
  'fishing-barbarian': "Otto's Grotto pond: the best spot; drop the fish; a games necklace is close ; Mount Quidamortem: bank at the Chambers of Xeric chest; a fish barrel helps long trips",
  'fishing-barbarian-3t': "Otto's Grotto pond: the best spot for 3-tick or cut-and-eat ; Mount Quidamortem: less intensive; bank at the Chambers of Xeric chest",
  'fishing-tempoross': 'Tempoross Cove (Ruins of Unkah ship): reach it by the ferry south of the Al Kharid bank',
  'fishing-monkfish': 'Piscatoris Fishing Colony: small net; needs Swan Song ; Raft spot north of Piscatoris beach: spots do not deplete; needs 75 Sailing',
  'fishing-karambwan': 'Karambwanji spots north of fairy ring DKP: needs Tai Bwo Wannai Trio; bank with a crafting cape, ring of dueling or Sailor\'s amulet',
  'fishing-harpoon-2t': 'Port Piscarilius, west of the bank: lure two rats and time the ticks with a shortbow ; Fishing Guild (PvP world): darts from another account for about 5% more',
  'fishing-leechfin': 'Vampyrium, fishing spots under the Ruined Village: needs a big fishing net and Blood Moon Rises',
  'fishing-infernal-eel': 'Inner Mor Ul Rek, south-eastern area: show your fire cape to the TzHaar-Ket guard',
  'fishing-minnows': "Kylie Minnow's platform, Fishing Guild: needs the Fishing Contest and the angler outfit",
  'fishing-anglerfish': 'Port Piscarilius (on land): needs sandworms and a fishing rod ; Sea spot north-east of the Piscarilius foodhall: never moves; needs a player boat',
  'fishing-dark-crabs': 'Resource Area, deep Wilderness: needs the Elite Wilderness Diary; risk from other players',
  'fishing-sacred-eel': 'Zul-Andra: after part of Regicide; needs a knife and 72 Cooking for the scales',
  'fishing-drift-net': 'Fossil Island underwater (Ceto): 200 numulites a day or 20,000 for permanent access; needs 47 Fishing, 44 Hunter and Bone Voyage',
  // --- Mining
  'mining-early': 'Lumbridge Swamp mine: copper and tin rocks, fewer players',
  'mining-iron': "Legends' Guild mine: a triangle of 3 iron rocks, and a tick spot of 4 ; Al Kharid Mine: a triangle of 3 iron rocks ; Piscatoris Mine: a triangle of 3 iron rocks",
  'mining-motherlode': 'Motherlode Mine, Falador: bank chest and hopper close; a skills necklace goes to the Mining Guild; the Medium Falador Diary shortcut needs 54 Agility',
  'mining-gems': 'Underground Shilo Village mine: bank deposit box close; needs the Medium Karamja Diary',
  'mining-calcified': 'Cam Torum Mine: needs Perilous Moons started; no bank close by',
  'mining-blast': 'Blast Mine, Lovakengj: bank chests in the area; run north from the Lovakengj minecart station; needs a chisel, tinderbox and dynamite',
  'mining-granite-3t': 'Cape Conch mine: the best spot; needs part of Troubled Tortugans ; Bandit Camp quarry: needs desert heat protection',
  'mining-rubium': 'Charred Dungeon, Charred Island: the Red Rock teleport via a Sailors\' amulet; needs 60 Sailing and dragonfire protection',
  'mining-volcanic': 'Volcanic Mine, Fossil Island volcano: bank chest in the lobby; 30 numulite per entry; a volcanic mine teleport helps',
  'mining-guild-iron': 'Mining Guild (members area): a triangle spot near the bank chest, with respawn time halved',
  'mining-lead': 'Deepfin Mine: needs 67 Sailing; mining gloves help',
  'mining-crashed-star': 'Wherever a Shooting Star lands: no bank close by; stardust is sold at Dusuri\'s Star Shop; avoid the Wilderness',
  'mining-shale': 'Infernal shale, Chasm of Fire: needs A Kingdom Divided',
  'mining-gems-3t': 'Underground Shilo Village mine: 3-tick; bank deposit box close; needs the Medium Karamja Diary',
  // --- Hunter
  'hunter-early': 'Feldip Hunter area: where most players start ; Rellekka Hunter area (snow): polar kebbits from level 1 ; Piscatoris Hunter area: common kebbits from level 3 ; Uzer Hunter area (desert): golden warblers from level 5',
  'hunter-weasels': 'Feldip Hunter area: Feldip weasels in the jungle',
  'hunter-ruby-harvest': 'Kourend Woodland: ruby harvest butterflies from level 15 ; Piscatoris Hunter area: ruby harvest from level 23',
  'hunter-jerboas': 'Avium Savannah: embertailed jerboas; box traps need Eagles\' Peak',
  'hunter-falconry': 'Piscatoris falconry area: spotted kebbits (43) and dark kebbits (57); rent a gyr falcon from Matthias',
  'hunter-birdhouses': 'Fossil Island: four dedicated bird house spots ; Mushroom Forest and the Fossil Island volcano: more spots from level 5',
  'hunter-salamanders': 'Uzer Hunter area (desert): orange salamanders ; Necropolis Hunter area: orange salamanders',
  'hunter-razorbacks': 'Piscatoris Hunter area: razor-backed kebbits',
  'hunter-rumours': 'Hunter Guild, Avium Savannah: Hunters\' Rumours are given there from level 46',
  'hunter-red-salamanders': 'Ourania Hunter area (lava): red salamanders',
  'hunter-black-salamanders': 'Bone Yard Hunter area: black salamanders',
  'hunter-carnivorous-chins': 'Feldip Hunter area: carnivorous chinchompas ; Gwenith Hunter area: carnivorous chinchompas',
  'hunter-black-chins': 'Wilderness: black chinchompas; a Hunter cape teleports to the spot',
  'hunter-maniacal-monkeys': "Kruk's Dungeon, Ape Atoll: maniacal monkeys; a deadfall trap with a banana",
  'hunter-herbiboar': 'Mushroom Forest, Fossil Island: the herbiboar',
  'hunter-drift-nets': 'Fossil Island underwater: drift net fishing; needs 44 Hunter and 47 Fishing',
  // --- Agility (the course is the place; these add how to get in)
  'agility-brimhaven': 'Brimhaven Agility Arena: a 200 coin entry fee; trade tickets to Pirate Jackie the Fruit',
  'agility-ape-atoll': 'Ape Atoll: a ninja monkey or Kruk greegree is needed to enter; needs Monkey Madness I',
  'agility-shayzien': 'Shayzien Advanced Course: needs a crossbow and a mithril grapple',
  'agility-wilderness': 'Wilderness Agility Course: take an Ice Plateau teleport tablet, then run south-east; the Mage Arena bank is the closest',
  // --- Thieving
  'thieving-early': 'Around Lumbridge Castle: men and women (die in Lumbridge to heal) ; The man by the Draynor Agility start: trapped in a house ; East Ardougne door: pick the lock at level 1, no lockpick needed',
  'thieving-bakery': 'East Ardougne market, the eastern bakery stall: stand under the baker to avoid the guards',
  'thieving-hosidius-stalls': 'Easternmost house near the beach: two stalls close together ; Hosidius market: bring baskets to bank the fruit',
  'thieving-master-farmers': 'Draynor Village master farmer ; Farming Guild master farmers ; Hosidius master farmers',
  'thieving-blackjack': 'Pollnivneach bearded bandits: Ali the Dyer\'s house resets them; needs part of The Feud ; South of Pollnivneach: Menaphite thugs from level 65',
  'thieving-artefacts': 'Port Piscarilius: Captain Khaled assigns the house; a lockpick is needed ; Book of the Dead teleports to Fisher\'s Flute',
  'thieving-port-roberts-stalls': 'Port Roberts marketplace: stalls that never deplete; needs 50 Sailing to dock',
  'thieving-varlamore-valuables': 'Civitas illa Fortis houses: needs Children of the Sun',
  'thieving-knights': 'Lure north of the Ardougne market: the Medium Ardougne Diary helps',
  'thieving-sorceress-garden': 'The Summer garden from 65 Thieving: talk to Osman first',
  'thieving-pyramid': 'Sophanem: needs Icthlarin\'s Little Helper, or a Jalsavrah sceptre teleport; a pharaoh\'s sceptre goes straight to the guardian mummy',
  'thieving-dorgesh-chests': 'Dorgesh-Kaan: two houses with two chests each; a lockpick is needed',
  'thieving-rogues-castle': 'Rogues\' Castle chests, Wilderness: use a Wilderness obelisk to level 50; needs the Hard Wilderness Diary ; Knife to slash the web, then the Ardougne or Edgeville lever',
  'thieving-elves': 'Prifddinas elves: needs Song of the Elves',
  'thieving-master-farmers-high': 'Draynor Village, Farming Guild or Hosidius master farmers: the Hard Ardougne Diary means no failures at 94 Thieving',
  // --- Runecraft
  'runecraft-ourania': 'Ourania Cave, south of West Ardougne: Eniola at the entrance banks for 20 runes of one type ; Ourania Teleport (71 Magic, needs Lunar Diplomacy)',
  'runecraft-daeyalt-ourania': 'Ourania Altar: mine daeyalt shards (60 Mining) and craft there; needs Sins of the Father',
  'runecraft-lava': 'Fire Altar: bring essence and equal earth runes; ring of the elements or ring of dueling to reach it',
  'runecraft-gotr': 'Guardians of the Rift: needs Temple of the Eye (Enter the Abyss first)',
  'runecraft-nature': 'Abyss: through the Mage of Zamorak (Wilderness level 5, north of Edgeville) ; Fairy ring CKR',
  'runecraft-cosmic-double': 'Abyss: the fastest method per the guide ; Zanaris, by fairy ring; needs Lost City',
  'runecraft-blood': 'Arceuus essence mine, then the blood altar: a one-click setup is in the guide',
  'runecraft-astral-double': 'Lunar altar: Tele Group Moonclan, then run south-east; needs Lunar Diplomacy',
  'runecraft-soul': 'Arceuus essence mine: the same loop as blood runes',
  'runecraft-aether': 'Cosmic Altar via Zanaris: soul runes and an aether catalyst',
  'runecraft-nature-double': 'Nature altar: the achievement cape teleports to Jarr',
  'runecraft-nature-cape': 'Nature altar: the achievement diary cape teleports to Kaleb Paramaya',
  'runecraft-law-double': 'Entrana Law altar: Teleport to Boat from Entrana; a Sailors\' amulet or enchanted lyre reaches Entrana',
  'runecraft-wrath': "Myths' Guild cave altar: run through the cave with a mythical cape; needs Dragon Slayer II",
  // --- Farming and Slayer
  'farming-tithe': 'Hosidius, south-east side of the village: a minigame from 34 Farming; the Minigame Teleport works after one visit',
  'slayer-tasks': 'Turael or Aya: no requirements; the house south of the Burthorpe general store ; Spria: needs A Porcine of Interest; a house in Draynor Village ; Mazchna or Achtryn: combat level 20; north-east of Canifis',
  'slayer-konar': 'Summit of Mount Karuulm (Konar): combat level 75; Rada\'s blessing teleports to Mount Karuulm',
  // --- Prayer
  'prayer-boneyard': 'Bone Yard, Wilderness level 32: ring of dueling to Ferox Enclave, then run north-east',
  'prayer-ectofuntus': 'Ectofuntus, Port Phasmatys: the ectophial teleports there; a Varrock tablet banks',
  'prayer-chaos': 'Chaos Temple altar, Wilderness level 38: Ghorrock Teleport, then run south ; Chaos Temple altar: an Elder Chaos druid unnotes bones for 50 gp',
  'prayer-libation': 'The Teomat: the libation bowl; the Shrine of Ralos restores prayer ; Exposed altar at the Teomat: blesses wine and bones first',
  'prayer-dragon': 'Your house, gilded altar (75 Construction): light both burners for 350% XP ; Rimmington house portal: a hosted altar (worlds 330, 465, 512) ; Chaos Temple altar: twice the XP per bone of a gilded altar',
  'prayer-superior': 'Your house, gilded altar (75 Construction) ; Rimmington house portal: a hosted altar (worlds 330, 465, 512) ; Chaos Temple altar, Wilderness level 38: noted bones',
  'prayer-chaos-dragon': 'Chaos Temple altar, Wilderness level 38: Ghorrock Teleport, then run south ; The same altar by Cemetery Teleport: slower, lower requirements',
  'prayer-wildy-altar': 'Chaos Temple altar, Wilderness level 38: the same altar',
  // --- Fletching, Cooking, Firemaking
  'fletching-vale-totems': 'Auburn Valley totem sites (8): needs the Vale Totems miniquest; a log basket lets you build all 8 on a loop',
  'cooking-early': 'Lumbridge Castle range: needs Cook\'s Assistant; 22 squares from the bank',
  'cooking-karambwan': "Hosidius kitchen (AFK): the best option up to level 96 ; Rogues' Den range: AFK from level 96",
  'cooking-swordfish': "Hosidius kitchen: needs cooking gauntlets ; Rogues' Den: swordfish 77 to 80, lobster 61 to 68",
  'cooking-monkfish': 'Hosidius kitchen: needs cooking gauntlets',
  'cooking-sharks': 'Hosidius kitchen: sharks from 80 to 84; needs cooking gauntlets',
  'cooking-anglerfish': "Hosidius kitchen: anglerfish from 84 to 93 ; Rogues' Den: anglerfish from 93 to 99",
  'cooking-manta': 'Hosidius kitchen: manta rays from 91 to 99',
  'cooking-karambwan-1t': "Rogues' Den fire: next to the bank, the best 1-tick rate ; Myths' Guild stove: bank diagonal; needs Dragon Slayer II ; Inner Mor Ul Rek sulphur vent: bank next to it; needs a fire cape",
  'firemaking-campfire': "Grand Exchange: a campfire next to the bank ; Rogues' Den: a campfire next to the bank ; Crafting Guild: a campfire next to the bank",
  'firemaking-logs': 'Grand Exchange, east side: the bank is one tile from the burn spot ; Varrock fountain: Varrock west bank ; Seers\' Village bank: Camelot Teleport',
  'firemaking-burn-30': 'Grand Exchange, east side: the bank is one tile away ; Varrock fountain: Varrock west bank by Varrock Teleport ; Seers\' Village bank: Camelot Teleport',
  'firemaking-burn-45': 'Grand Exchange, east side: the bank is one tile away ; Varrock fountain: Varrock west bank by Varrock Teleport ; Seers\' Village bank: Camelot Teleport',
  'firemaking-wintertodt': 'Wintertodt camp: official worlds 307, 309, 311, 389 and 402 ; Games necklace (after Veos ship): a bank chest east of the necklace spot ; Arceuus Home Teleport: speak to Tyss',
  'firemaking-burn-75': 'Grand Exchange, east side: magic logs from 75 to 90 ; Varrock fountain: Varrock west bank by Varrock Teleport ; Seers\' Village bank: Camelot Teleport',
  'firemaking-burn-90': 'Grand Exchange, east side: redwood logs from 90 to 99 ; Varrock fountain: Varrock west bank ; Rosewood logs at 92 cost less (about 4 hours more)',
  // --- Crafting and Smithing
  'crafting-opal-jewellery': 'Wyrmscraig furnace: 10 tiles from the bank; needs Fallen From Grace ; Prifddinas furnace: 11 tiles; needs Song of the Elves ; Edgeville furnace: 14 tiles, no requirements',
  'crafting-jade-jewellery': 'Wyrmscraig furnace: 10 tiles from the bank; needs Fallen From Grace ; Prifddinas furnace: 11 tiles; needs Song of the Elves ; Edgeville furnace: 14 tiles, no requirements',
  'crafting-topaz-jewellery': 'Wyrmscraig furnace: 10 tiles from the bank; needs Fallen From Grace ; Prifddinas furnace: 11 tiles; needs Song of the Elves ; Edgeville furnace: 14 tiles, no requirements',
  'crafting-flax-weaving': 'Fossil Island: a spinning wheel and loom near a bank',
  'crafting-drift-nets': 'Fossil Island Museum Camp: a loom and a bank chest',
  'crafting-light-orbs': 'Dorgesh-Kaan goblin lamps: a wire machine and a bank in the city; needs The Lost Tribe',
  'smithing-early': 'Anvil south of the west Varrock bank: used for levels 1 to 40 ; Yanille anvil: slightly further ; Prifddinas Trahaearn anvil: the closest to a bank; needs Song of the Elves',
  'smithing-iron-platebodies': 'Anvil south of the west Varrock bank ; Prifddinas Trahaearn anvil: the closest to a bank; needs Song of the Elves ; Yanille anvil: slightly further',
  'smithing-giants-foundry': "Giants' Foundry: forge swords for Kovac; needs Sleeping Giants",
  'smithing-giants-foundry-2': "Giants' Foundry: iron and steel alloy from 30 Smithing; needs Sleeping Giants",
  'smithing-giants-foundry-3': "Giants' Foundry: steel and mithril alloy from 50 Smithing; needs Sleeping Giants",
  'smithing-giants-foundry-4': "Giants' Foundry: mithril and adamantite alloy from 70 Smithing; needs Sleeping Giants",
  'smithing-giants-foundry-5': "Giants' Foundry: adamantite and runite alloy from 85 Smithing; needs Sleeping Giants",
  'smithing-blast-iron': 'Blast Furnace, Keldagrim: needs The Giant Dwarf started; official worlds put 72,000 coins an hour into the coffer',
  'smithing-blast-furnace': 'Blast Furnace, Keldagrim: steel bars from 30 Smithing; official worlds put 72,000 coins an hour into the coffer',
  'smithing-blast-gold': 'Blast Furnace, Keldagrim: goldsmith gauntlets; ice gloves are needed to cool the bars',
  'smithing-blast-adamant': 'Blast Furnace, Keldagrim: adamantite bars from 70 Smithing',
  'smithing-blast-runite': 'Blast Furnace, Keldagrim: runite bars from 85 Smithing',
  'smithing-platebodies': 'Prifddinas Trahaearn anvil: the closest to a bank ; Anvil south of the west Varrock bank (before Song of the Elves) ; Yanille anvil: slightly further',
  'smithing-mithril-platebodies': 'Prifddinas Trahaearn anvil: the closest to a bank ; Anvil south of the west Varrock bank (before Song of the Elves) ; Yanille anvil: slightly further',
  'smithing-adamant-platebodies': 'Prifddinas Trahaearn anvil: the closest to a bank ; Anvil south of the west Varrock bank ; Yanille anvil',
  // --- Construction
  'construction-mahogany-beginner': 'Mahogany Homes: Amy in Falador; needs a player-owned house ; Contractors: Marlo (Varrock), Ellie (East Ardougne), Angelo (Hosidius)',
  'construction-mahogany-novice': 'Mahogany Homes: Amy in Falador; needs a player-owned house ; Contractors: Marlo (Varrock), Ellie (East Ardougne), Angelo (Hosidius)',
  'construction-mahogany-adept': 'Mahogany Homes: Amy in Falador; needs a player-owned house ; Contractors: Marlo (Varrock), Ellie (East Ardougne), Angelo (Hosidius)',
  'construction-mahogany-homes': 'Mahogany Homes Expert contracts: Falador, Varrock, East Ardougne and Hosidius; needs a player-owned house',
  'construction-oak-larders': 'Your house, kitchen room: oak larders (8 oak planks each)',
  'construction-mythical-capes': 'Your house: mounted mythical capes (3 teak planks each); needs Dragon Slayer II',
  'construction-mahogany-tables': 'Your house, dining room: mahogany tables (6 planks each)',
  'construction-oak-doors': 'Your house: the demon butler fetches 25 oak planks',
  'construction-gnome-benches': 'Your superior garden: gnome benches (level 77 to build); two adjacent hotspots',
  // --- Combat
  'attack-crabs': 'Ammonite Crabs (Fossil Island): 100 HP; needs Bone Voyage ; Sand Crabs (Hosidius south coast): a bank chest on the beach ; Rock Crabs (north of Rellekka): no quest, 50 HP, less crowded',
  'attack-sand-crabs': 'Sand Crabs (Avium Savannah): less competition; needs Children of the Sun ; Sand Crabs (Hosidius south coast): a bank chest mid-beach and an altar close ; Sand Crabs (Crabclaw Isle): needs 10,000 coins; often occupied',
  'attack-gemstone-crab': 'Gemstone Crab (Tlati Rainforest): needs Children of the Sun; caves link its 3 spawns',
  'attack-gemstone-crab-mid': 'Gemstone Crab (Tlati Rainforest): needs Children of the Sun; caves link its 3 spawns',
  'attack-gemstone-crab-high': 'Gemstone Crab (Tlati Rainforest): needs Children of the Sun; caves link its 3 spawns',
  'attack-scurrius': 'Scurrius (Varrock Sewers): the manhole is just east of Varrock Palace; a free instance',
  'attack-maniacal-monkeys': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll): needs Monkey Madness II chapter II started; bring a light source",
  'hitpoints-crabs': 'Ammonite Crabs (Fossil Island): 100 HP; needs Bone Voyage ; Sand Crabs (Hosidius south coast): a bank chest on the beach ; Rock Crabs (north of Rellekka): no quest, 50 HP',
  'hitpoints-maniacal-monkeys': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll): needs Monkey Madness II chapter II started; bring a light source",
  'ranged-cannon': 'Castle Wars ogres (east of Castle Wars): needs only Dwarf Cannon; crowded ; Combat Training Camp ogres: needs Biohazard; less crowded ; Jatizso ice trolls (north): needs Fremennik Trials; slower, with a coal rock safespot',
  'ranged-crabs': 'Gemstone Crab (Tlati Rainforest): the main idle Ranged method; needs Children of the Sun ; Sand Crabs (Avium Savannah): AFK-able, less crowded than Hosidius',
  'ranged-pest-control': 'Pest Control minigame: the veteran boat (combat level 100 advised)',
  'ranged-nmz': 'Nightmare Zone minigame: venator bow, super ranging potions and absorptions',
  'ranged-venator-monkeys': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll): amethyst arrows; a light source is needed",
  'ranged-grey-chins': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll) ; Skeletal monkeys (Ape Atoll Dungeon): only if Kruk's Dungeon is not open to you",
  'ranged-red-chins': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll) ; Skeletal monkeys (Ape Atoll Dungeon): only if Kruk's Dungeon is not open to you",
  'ranged-black-chins': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll)",
  'defence-red-chins': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll)",
  'defence-black-chins': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll)",
  'magic-grand-library': 'Arceuus Library, Kourend: no minimum level; the Kourend Library RuneLite plugin is advised',
  'magic-monkeys-burst': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll): bring a light source",
  'magic-monkeys-barrage': "Maniacal monkeys (Kruk's Dungeon, Ape Atoll): bring a light source",
}

/** One entry as a list of { name, note }. */
export function parsePlaces(text) {
  return String(text)
    .split(' ; ')
    .map((part) => {
      const i = part.indexOf(': ')
      return i < 0 ? { name: part.trim(), note: '' } : { name: part.slice(0, i).trim(), note: part.slice(i + 2).trim() }
    })
    .filter((p) => p.name)
}

export const METHOD_LOCATIONS = Object.fromEntries(Object.entries(RAW).map(([id, text]) => [id, parsePlaces(text)]))

/** The places for a method, best first: [{ name, note }] (empty when the wiki names none). Strength and Defence use the Attack entry of the same monster. */
export function locationsFor(method) {
  const id = method?.id
  if (!id) return []
  if (METHOD_LOCATIONS[id]) return METHOD_LOCATIONS[id]
  if (method.skill === 'Strength' || method.skill === 'Defence') return METHOD_LOCATIONS[id.replace(/^(strength|defence)-/, 'attack-')] || []
  return []
}

/** The first place or two as one short line ("Woodcutting Guild, Seers' Village bank"), or '' when there are none. */
export function placesLine(method, count = 2) {
  return locationsFor(method)
    .slice(0, count)
    .map((p) => p.name)
    .join(' · ')
}

// Place names whose first part is not the Wiki's page title.
const WIKI_TITLES = {
  'Infernal shale, Chasm of Fire': 'Chasm of Fire',
  'Resource Area, deep Wilderness': 'Wilderness Resource Area',
  'Chaos Temple altar, Wilderness level 38': 'Chaos Temple (Wilderness)',
  "Kylie Minnow's platform, Fishing Guild": 'Fishing Guild',
  'East Ardougne market, the eastern bakery stall': 'Ardougne market',
  'Inner Mor Ul Rek, south-eastern area': 'Mor Ul Rek',
  "Rogues' Castle chests, Wilderness": "Rogues' Castle",
}

/**
 * The Wiki's search for a place: an exact page title opens that page (and its map), anything else lists the closest pages. The name is cut at a bracket
 * or comma, so "Blast Mine, Lovakengj" looks up "Blast Mine" (the Wiki has no page for the whole string).
 */
export function wikiUrl(name) {
  const full = String(name).trim()
  const term = (WIKI_TITLES[full] || full.replace(/\s*\(.*$/, '').replace(/\s*,.*$/, '')).trim()
  return `https://oldschool.runescape.wiki/?search=${encodeURIComponent(term)}`
}
