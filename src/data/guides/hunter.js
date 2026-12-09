// The Hunter guide: where to trap and track, from the first bird snares to black chinchompas, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements all come from the planner's own numbers. `requirements` on a spot is what getting in needs and is added to each way trained there.
// Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js). `also` are ways to hunt with no place on the map yet.
export const HUNTER_GUIDE = {
  skill: 'Hunter',
  slug: 'hunter',
  noun: 'spot',
  accent: '#d46a5a',
  short: 'Every hunting area, and the best one at your level.',
  title: 'Hunter map',
  seoTitle: 'OSRS Hunter Map: Where to Train Hunter at Every Level',
  seoDescription: 'Every OSRS Hunter area on one map: levels, requirements and XP per hour, with the best creature to hunt at your level.',
  lead: 'Every Hunter area on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'feldip', name: 'Feldip Hunter area', region: 'Kandarin', x: 2590, y: 2930, methodIds: ['hunter-early', 'hunter-weasels', 'hunter-red-chins'], reach: ['Feldip Hills teleport scroll', 'Spirit tree to Feldip Hills, then run east'], note: 'Bird snares for crimson swifts and tropical wagtails, weasels to track, and red chinchompas once you reach 63.' },
    { id: 'piscatoris', name: 'Piscatoris Hunter area', region: 'Kandarin', x: 2330, y: 3590, methodIds: ['hunter-ruby-harvest', 'hunter-razorbacks'], reach: ['Piscatoris teleport scroll', 'Fairy ring AKQ'], note: 'Ruby harvest butterflies and razor-backed kebbits, north of Eagles\' Peak.' },
    { id: 'falconry', name: 'Piscatoris falconry', region: 'Kandarin', x: 2370, y: 3625, methodIds: ['hunter-falconry'], reach: ['Piscatoris teleport scroll', 'Fairy ring AKQ'], note: 'Rent a gyr falcon and a falconer\'s glove from Matthias for 500 coins, then catch spotted and dark kebbits.' },
    { id: 'ourania', name: 'Ourania Hunter area', region: 'Kandarin', x: 2440, y: 3240, methodIds: ['hunter-red-salamanders'], reach: ['Ourania Teleport', 'Spirit tree to the Battlefield, then walk west', 'Ardougne cloak to Ardougne Monastery, then walk west'], note: 'Net-trap red salamanders. A small fishing net and rope go on a young tree.' },
    { id: 'locus-oasis', name: 'Avium Savannah jerboas', region: 'Varlamore', x: 1640, y: 3010, methodIds: ['hunter-jerboas'], reach: ['Fairy ring AJP, then run south-east'], note: 'Box-trap embertailed jerboas in the savannah around Locus Oasis.' },
    { id: 'hunter-guild', name: 'Hunter Guild', region: 'Varlamore', x: 1560, y: 3050, methodIds: ['hunter-rumours', 'hunter-carnivorous-chins'], reach: ['Hunter cape', 'Quetzal whistle', 'Fairy ring AJP, then run north-west'], note: 'Rumours are handed out under the guild, and carnivorous chinchompas are trapped just outside. Needs 46 Hunter, which cannot be boosted.' },
    { id: 'wilderness-chins', name: 'Wilderness Hunter area', region: 'Wilderness', x: 3140, y: 3780, methodIds: ['hunter-black-chins'], reach: ['Wilderness obelisk to level 35, then run south-east', 'Ring of dueling to Ferox Enclave, then run north'], note: 'Black chinchompas in the Wilderness, around level 33 to 36. You can be attacked and you can lose your items.' },
    { id: 'fossil-herbiboar', name: 'Mushroom Forest (herbiboar)', region: 'Fossil Island', x: 3680, y: 3880, methodIds: ['hunter-herbiboar'], reach: ['Digsite pendant to Fossil Island, then the magic mushtree'], note: 'Track the herbiboar by its trails, and harvest it with 31 Herblore.' },
    { id: 'fossil-birdhouses', name: 'Verdant Valley bird houses', region: 'Fossil Island', x: 3762, y: 3760, methodIds: ['hunter-birdhouses'], reach: ['Digsite pendant to Fossil Island, then the magic mushtree'], note: 'Four bird houses on the island: two here, one in Mushroom Forest and one at Tar Swamp. A quick run every so often.' },
    { id: 'kruks', name: 'Kruk\'s Dungeon', region: 'Ape Atoll', x: 2762, y: 2740, methodIds: ['hunter-maniacal-monkeys'], reach: [], note: 'Low-effort hunting of maniacal monkeys with deadfall traps and bananas.' },
    { id: 'pandemonium', name: 'Pandemonium', region: 'Sailing', x: 3038, y: 2985, methodIds: ['hunter-red-crabs'], reach: [], note: 'Two-trap red crab hunting.' },
  ],
  also: [
    { name: 'Orange salamanders', region: 'Kharidian Desert', methodIds: ['hunter-salamanders'] },
    { name: 'Black salamanders', region: 'Wilderness', methodIds: ['hunter-black-salamanders'] },
    { name: 'Rainbow crabs', region: 'Sailing', methodIds: ['hunter-rainbow-crabs'] },
    { name: 'Drift nets', region: 'Fossil Island', methodIds: ['hunter-drift-nets'] },
  ],
  routes: [],
  tips: [],
}
