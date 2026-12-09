// The Thieving guide: where to pickpocket, steal and pick locks, from the first men to the Prifddinas elves, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements all come from the planner's own numbers. `requirements` on a spot is what getting in needs and is added to each way trained there.
// Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js). `also` are ways to thieve with no place on the map yet.
export const THIEVING_GUIDE = {
  skill: 'Thieving',
  slug: 'thieving',
  noun: 'spot',
  accent: '#a98be0',
  short: 'Every thieving spot, and the best at your level.',
  title: 'Thieving map',
  seoTitle: 'OSRS Thieving Map: Where to Train Thieving at Every Level',
  seoDescription: 'Every OSRS Thieving spot on one map: levels, requirements and XP per hour, with the best place to steal at your level.',
  lead: 'Every Thieving spot on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'lumbridge', name: 'Lumbridge', region: 'Misthalin', x: 3222, y: 3218, methodIds: ['thieving-early'], reach: ['Lumbridge Teleport'], note: 'Pickpocket men and women around the castle to start.' },
    { id: 'ardougne', name: 'East Ardougne market', region: 'Kandarin', x: 2655, y: 3302, methodIds: ['thieving-bakery', 'thieving-knights'], reach: ['Ardougne Teleport'], note: 'The bakery stall from 5, and the Knights of Ardougne from 55. Stand under the baker to stay clear of the guards.' },
    { id: 'hosidius', name: 'Hosidius fruit stalls', region: 'Kourend', x: 1800, y: 3505, methodIds: ['thieving-hosidius-stalls'], reach: [], note: 'Two fruit stalls in the easternmost house by the beach. Guard dogs patrol nearby.' },
    { id: 'draynor', name: 'Master Farmers', region: 'Misthalin', x: 3085, y: 3251, methodIds: ['thieving-master-farmers', 'thieving-master-farmers-high'], reach: [], note: 'One at Draynor Village. Others are south of Varrock, north of East Ardougne, at Hosidius and at the Farming Guild.' },
    { id: 'pollnivneach', name: 'Pollnivneach', region: 'Kharidian Desert', x: 3360, y: 2975, methodIds: ['thieving-blackjack'], reach: [], note: 'Blackjack the bandits and Menaphite thugs. Needs a blackjack and part of The Feud.' },
    { id: 'port-piscarilius', name: 'Port Piscarilius', region: 'Kourend', x: 1823, y: 3743, methodIds: ['thieving-artefacts'], reach: [], note: 'Talk to Captain Khaled in the foodhall. Needs a lockpick or hair clip. 49 Thieving cannot be boosted.' },
    { id: 'civitas', name: 'Civitas illa Fortis', region: 'Varlamore', x: 1680, y: 3125, methodIds: ['thieving-varlamore-valuables'], reach: [], note: 'Three houses to burgle with keys pickpocketed from citizens in the bazaar. Needs Children of the Sun.' },
    { id: 'sorceress-garden', name: 'Sorceress\'s Garden', region: 'Kharidian Desert', x: 3324, y: 3139, methodIds: ['thieving-sorceress-garden'], reach: ['Amulet of glory to Al Kharid', 'Ring of dueling to the Emir\'s Arena'], note: 'Pick fruit in the Summer garden. The apprentice\'s house is north-east of Shantay Pass.' },
    { id: 'sophanem', name: 'Pyramid Plunder', region: 'Kharidian Desert', x: 3295, y: 2795, methodIds: ['thieving-pyramid'], reach: ['Pharaoh\'s sceptre', 'Magic carpet from Pollnivneach'], note: 'Jalsavrah Pyramid in Sophanem. Needs 21 Thieving to start, with a new room every ten levels.' },
    { id: 'dorgesh-kaan', name: 'Dorgesh-Kaan', region: 'Misthalin', x: 3169, y: 3172, methodIds: ['thieving-dorgesh-chests'], reach: [], note: 'Rich chests in the goblin city under Lumbridge Swamp. Entered by the way in at the swamp caves.' },
    { id: 'darkmeyer', name: 'Darkmeyer', region: 'Morytania', x: 3600, y: 3365, methodIds: ['thieving-vyres'], reach: [], note: 'Low-click vyre pickpocketing. Needs Sins of the Father to get in.' },
    { id: 'rogues-castle', name: 'Rogues\' Castle', region: 'Wilderness', x: 3285, y: 3932, methodIds: ['thieving-rogues-castle'], reach: ['Hard Wilderness Diary obelisk to level 50 Wilderness'], note: 'Chests in the back courtyard, deep in the Wilderness. Search for traps first. You can be attacked and you can lose your items.' },
    { id: 'prifddinas', name: 'Prifddinas', region: 'Tirannwn', x: 2235, y: 3322, methodIds: ['thieving-elves'], reach: [], note: 'Pickpocket the elves, who drop enhanced teleport seeds. Needs Song of the Elves.' },
  ],
  also: [
    { name: 'Port Roberts market stalls', region: 'Sailing', methodIds: ['thieving-port-roberts-stalls'] },
  ],
  routes: [],
  tips: [],
}
