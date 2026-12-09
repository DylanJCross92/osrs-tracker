// The Agility guide: where each training course is, what it needs, and (from the planner's own catalog, never copied here) what it gives.
//
// Each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and requirements
// all come from the same numbers as the planner. A spot's own requirement is the easiest of its methods. Positions are read off the OSRS Wiki
// world map by eye (see data/guides/baseMap.js). `also` are courses with no place on the map yet.
export const AGILITY_GUIDE = {
  skill: 'Agility',
  slug: 'agility',
  noun: 'course',
  title: 'Agility course map',
  seoTitle: 'OSRS Agility Map: Every Course and What It Needs',
  seoDescription: 'Every OSRS Agility course on one map: levels, requirements and XP per hour, with the fastest course you can use at your level.',
  accent: '#8f9cf0',
  short: 'Every course, and the fastest one at your level.',
  lead: 'Every Agility training course on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'gnome', name: 'Tree Gnome Stronghold', region: 'Kandarin', x: 2475, y: 3437, methodIds: ['agility-gnome'] },
    { id: 'draynor', name: 'Draynor Village', region: 'Misthalin', x: 3103, y: 3279, methodIds: ['agility-draynor'] },
    { id: 'al-kharid', name: 'Al Kharid', region: 'Kharidian Desert', x: 3273, y: 3195, methodIds: ['agility-al-kharid'] },
    { id: 'varrock', name: 'Varrock', region: 'Misthalin', x: 3222, y: 3414, methodIds: ['agility-varrock'] },
    { id: 'canifis', name: 'Canifis', region: 'Morytania', x: 3507, y: 3485, methodIds: ['agility-canifis'] },
    { id: 'werewolf', name: 'Werewolf course', region: 'Morytania', x: 3541, y: 3469, methodIds: ['agility-werewolf'] },
    { id: 'falador', name: 'Falador', region: 'Asgarnia', x: 3036, y: 3342, methodIds: ['agility-falador'] },
    { id: 'seers', name: 'Seers\' Village', region: 'Kandarin', x: 2728, y: 3487, methodIds: ['agility-seers'] },
    { id: 'pollnivneach', name: 'Pollnivneach', region: 'Kharidian Desert', x: 3359, y: 2976, methodIds: ['agility-pollnivneach'] },
    { id: 'rellekka', name: 'Rellekka', region: 'Fremennik', x: 2625, y: 3677, methodIds: ['agility-rellekka'] },
    { id: 'ardougne', name: 'Ardougne', region: 'Kandarin', x: 2671, y: 3299, methodIds: ['agility-ardougne'] },
    { id: 'brimhaven', name: 'Brimhaven Agility Arena', region: 'Karamja', x: 2805, y: 3195, methodIds: ['agility-brimhaven'] },
    { id: 'ape-atoll', name: 'Ape Atoll', region: 'Ape Atoll', x: 2755, y: 2745, methodIds: ['agility-ape-atoll'] },
    { id: 'pyramid', name: 'Agility Pyramid', region: 'Kharidian Desert', x: 3358, y: 2828, methodIds: ['agility-pyramid', 'agility-pyramid-high'] },
    { id: 'shayzien', name: 'Shayzien', region: 'Kourend', x: 1500, y: 3600, methodIds: ['agility-shayzien'] },
    { id: 'colossal-wyrm', name: 'Colossal Wyrm Remains', region: 'Varlamore', x: 1660, y: 3010, methodIds: ['agility-colossal-wyrm', 'agility-colossal-wyrm-adv'] },
    { id: 'sepulchre', name: 'Hallowed Sepulchre', region: 'Morytania', x: 3608, y: 3348, methodIds: ['agility-sepulchre', 'agility-sepulchre-4', 'agility-sepulchre-5'] },
    { id: 'wilderness', name: 'Wilderness Agility Course', region: 'Wilderness', x: 2998, y: 3930, methodIds: ['agility-wilderness'] },
  ],
  also: [
    { name: 'Prifddinas', region: 'Tirannwn', methodIds: ['agility-prifddinas'] },
    { name: 'Prison of Ræun', region: 'Gielinor', methodIds: ['agility-prison-of-raun'] },
  ],
  routes: [],
  tips: [],
}
