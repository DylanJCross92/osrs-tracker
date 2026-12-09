// The Fishing guide: where to fish, from the first shrimps to anglerfish and dark crabs, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements come from the planner's own numbers. `requirements` on a spot is what getting in needs (a guild) and is added to each way trained there.
// Spots are in the order to prefer them when two give the same xp. Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js).
// `also` are ways to fish with no place on the map yet.
export const FISHING_GUIDE = {
  skill: 'Fishing',
  slug: 'fishing',
  noun: 'spot',
  accent: '#4cc3dc',
  short: 'Every fishing spot, and the best at your level.',
  title: 'Fishing map',
  seoTitle: 'OSRS Fishing Map: Where to Fish at Every Level',
  seoDescription: 'Every OSRS Fishing spot on one map: levels, requirements and XP per hour, with the best place to fish at your level.',
  lead: 'Every Fishing spot on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'draynor', name: 'Draynor Village', region: 'Misthalin', x: 3086, y: 3230, methodIds: ['fishing-early'], reach: ['Amulet of glory to Draynor Village'], note: 'Net fishing for shrimps and anchovies, beside the bank.' },
    { id: 'barbarian-village', name: 'Barbarian Village', region: 'Misthalin', x: 3105, y: 3431, methodIds: ['fishing-fly', 'fishing-fly-3t'], reach: [], note: 'Fly fishing on the river, with a permanent fire to cook and drop.' },
    { id: 'catherby', name: 'Catherby', region: 'Kandarin', x: 2837, y: 3432, methodIds: ['fishing-lobster'], reach: ['Catherby Teleport (Lunar spellbook)'], note: 'Lobster pots and harpoons on the shore, with a bank close.' },
    { id: 'fishing-guild', name: 'Fishing Guild', region: 'Kandarin', x: 2599, y: 3419, requirements: '68 Fishing', methodIds: ['fishing-sharks', 'fishing-minnows', 'fishing-lobster', 'fishing-harpoon-2t'], reach: ['Skills necklace'], note: 'Sharks and a bank by the water. Minnows on Kylie Minnow\'s platform need the Fishing Contest and the angler outfit. Needs 68 Fishing to go in (a boost counts).' },
    { id: 'tempoross', name: 'Tempoross Cove', region: 'Kharidian Desert', x: 3165, y: 2842, methodIds: ['fishing-tempoross'], reach: ['Ferry south of the Al Kharid bank'], note: 'The Tempoross minigame at the Ruins of Unkah.' },
    { id: 'otto', name: 'Otto\'s Grotto', region: 'Kandarin', x: 2500, y: 3490, methodIds: ['fishing-barbarian', 'fishing-barbarian-3t'], reach: ['Games necklace to the Barbarian Outpost'], note: 'The best spot for barbarian fishing: drop the fish, or 3-tick and cut and eat.' },
    { id: 'shilo', name: 'Shilo Village', region: 'Karamja', x: 2862, y: 2970, requirements: 'Shilo Village', methodIds: ['fishing-fly', 'fishing-fly-3t'], reach: [], note: 'Fly fishing, best if you bank the fish.' },
    { id: 'quidamortem', name: 'Mount Quidamortem', region: 'Kourend', x: 1245, y: 3560, methodIds: ['fishing-barbarian', 'fishing-barbarian-3t'], reach: [], note: 'A less busy barbarian fishing spot, with the Chambers of Xeric bank chest to bank at.' },
    { id: 'karambwan', name: 'Karambwanji spots', region: 'Karamja', x: 2899, y: 3119, methodIds: ['fishing-karambwan'], reach: ['Fairy ring DKP'], note: 'North of the fairy ring. Bank with a crafting cape, a ring of dueling or a Sailor\'s amulet.' },
    { id: 'piscatoris', name: 'Piscatoris Fishing Colony', region: 'Kandarin', x: 2340, y: 3698, methodIds: ['fishing-monkfish'], reach: [], note: 'Monkfish with a small net.' },
    { id: 'port-piscarilius', name: 'Port Piscarilius', region: 'Kourend', x: 1825, y: 3740, requirements: 'Piscarilius access', methodIds: ['fishing-anglerfish', 'fishing-harpoon-2t'], reach: [], note: 'Anglerfish on land (bring sandworms) and 2-tick harpooning west of the bank.' },
    { id: 'mor-ul-rek', name: 'Inner Mor Ul Rek', region: 'Karamja', x: 2860, y: 3170, methodIds: ['fishing-infernal-eel'], reach: [], note: 'Infernal eels in the south-east area. Show your fire cape to the TzHaar-Ket guard.' },
    { id: 'zul-andra', name: 'Zul-Andra', region: 'Tirannwn', x: 2200, y: 3055, methodIds: ['fishing-sacred-eel'], reach: ['Zul-Andra teleport'], note: 'Sacred eels, after part of Regicide. Bring a knife.' },
    { id: 'resource-area', name: 'Wilderness Resource Area', region: 'Wilderness', x: 3184, y: 3938, methodIds: ['fishing-dark-crabs'], reach: [], note: 'Dark crabs in the deep Wilderness. Other players can attack you here.' },
  ],
  also: [
    { name: 'Fossil Island underwater', region: 'Fossil Island', methodIds: ['fishing-drift-net'] },
    { name: 'Vampyrium', region: 'Varlamore', methodIds: ['fishing-leechfin'] },
  ],
  routes: [],
  tips: [],
}
