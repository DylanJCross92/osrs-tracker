// What farming runs are worth, from the OSRS Wiki's patch pages (Tree patch, Fruit tree patch, Special patches, Herb patch and the Farming
// training guide). Each kind of patch has the crops it grows. A crop is one planting of one patch:
//   level, xp     the level it needs, and the xp from one patch in one full cycle (planting plus checking health plus harvesting; herbs: planting plus eight herbs)
//   growth        minutes the crop takes to grow, so a patch can only be run again once that has passed
//   seed          what is planted (a sapling for trees), bought at the Grand Exchange price
//   pay           what the gardener wants to look after it ([item, how many]): bought in the worst case, grown yourself in the best
//   out           what the harvest is worth ([item, how many]), sold after the Grand Exchange tax. Hardwood and redwood give logs only by chopping, so nothing here.
// patches is how many of that kind a run normally visits. minutes is the time one run actually takes (the wiki puts a run of 14 patches at about
// 5 minutes 20 seconds, so a little under half a minute a patch).
const crop = (name, level, xp, growth, seed, pay = [], out = []) => ({ name, level, xp, growth, seed, pay, out })
const herb = (name, level, xp, seed, grimy) => crop(name, level, xp, 80, seed, [], [[grimy, 1]])

export const FARM_PATCHES = [
  {
    id: 'herb', short: 'Herbs', name: 'Herb runs', patches: 9, minutes: 4,
    crops: [
      herb('Guam', 9, 111, 'Guam seed', 'Grimy guam leaf'),
      herb('Marrentill', 14, 133.5, 'Marrentill seed', 'Grimy marrentill'),
      herb('Tarromin', 19, 160, 'Tarromin seed', 'Grimy tarromin'),
      herb('Harralander', 26, 213.5, 'Harralander seed', 'Grimy harralander'),
      herb('Ranarr', 32, 271, 'Ranarr seed', 'Grimy ranarr weed'),
      herb('Toadflax', 38, 342, 'Toadflax seed', 'Grimy toadflax'),
      herb('Irit', 44, 431, 'Irit seed', 'Grimy irit leaf'),
      herb('Avantoe', 50, 546.5, 'Avantoe seed', 'Grimy avantoe'),
      herb('Kwuarm', 56, 693, 'Kwuarm seed', 'Grimy kwuarm'),
      herb('Snapdragon', 62, 875.5, 'Snapdragon seed', 'Grimy snapdragon'),
      herb('Cadantine', 67, 1066.5, 'Cadantine seed', 'Grimy cadantine'),
      herb('Lantadyme', 73, 1346.5, 'Lantadyme seed', 'Grimy lantadyme'),
      herb('Dwarf weed', 79, 1706.5, 'Dwarf weed seed', 'Grimy dwarf weed'),
      herb('Torstol', 85, 1995.5, 'Torstol seed', 'Grimy torstol'),
    ],
  },
  {
    id: 'tree', short: 'Trees', name: 'Tree runs', patches: 6, minutes: 3,
    crops: [
      crop('Oak', 15, 481.3, 160, 'Oak sapling', [['Tomatoes(5)', 1]]),
      crop('Willow', 30, 1481.5, 240, 'Willow sapling', [['Apples(5)', 1]]),
      crop('Maple', 45, 3448.4, 320, 'Maple sapling', [['Oranges(5)', 1]]),
      crop('Yew', 60, 7150.9, 400, 'Yew sapling', [['Cactus spine', 10]]),
      crop('Magic', 75, 13913.8, 480, 'Magic sapling', [['Coconut', 25]]),
    ],
  },
  {
    id: 'fruit', short: 'Fruit trees', name: 'Fruit tree runs', patches: 6, minutes: 3,
    crops: [
      crop('Apple', 27, 1272.5, 960, 'Apple sapling', [['Sweetcorn', 9]], [['Cooking apple', 6]]),
      crop('Banana', 33, 1841.5, 960, 'Banana sapling', [['Apples(5)', 4]], [['Banana', 6]]),
      crop('Orange', 39, 2586.7, 960, 'Orange sapling', [['Strawberries(5)', 3]], [['Orange', 6]]),
      crop('Curry', 42, 3036.9, 960, 'Curry sapling', [['Bananas(5)', 5]], [['Curry leaf', 6]]),
      crop('Pineapple', 51, 4791.7, 960, 'Pineapple sapling', [['Watermelon', 10]], [['Pineapple', 6]]),
      crop('Papaya', 57, 6380.4, 960, 'Papaya sapling', [['Pineapple', 10]], [['Papaya fruit', 6]]),
      crop('Palm', 68, 10509.6, 960, 'Palm sapling', [['Papaya fruit', 15]], [['Coconut', 6]]),
      crop('Dragonfruit', 81, 17895, 960, 'Dragonfruit sapling', [['Coconut', 15]], [['Dragonfruit', 6]]),
    ],
  },
  {
    id: 'hardwood', short: 'Hardwoods', name: 'Hardwood trees', patches: 3, minutes: 2,
    crops: [
      crop('Teak', 35, 7325, 4480, 'Teak sapling', [['Limpwurt root', 15]]),
      crop('Mahogany', 55, 15783, 5120, 'Mahogany sapling', [['Yanillian hops', 25]]),
      crop('Camphor', 66, 17928, 5120, 'Camphor sapling', [['White berries', 10]]),
      crop('Ironwood', 80, 20525, 5120, 'Ironwood sapling', [['Curry leaf', 10]]),
      crop('Rosewood', 92, 23352, 5760, 'Rosewood sapling', [['Dragonfruit', 8]]),
    ],
  },
  { id: 'calquat', short: 'Calquat', name: 'Calquat', patches: 3, minutes: 1.5, crops: [crop('Calquat', 72, 12516.5, 1280, 'Calquat sapling', [['Poison ivy berries', 8]], [['Calquat fruit', 6]])] },
  { id: 'celastrus', short: 'Celastrus', name: 'Celastrus', patches: 1, minutes: 0.5, crops: [crop('Celastrus', 85, 14404.5, 800, 'Celastrus sapling', [['Potato cactus', 8]], [['Celastrus bark', 9]])] },
  { id: 'redwood', short: 'Redwood', name: 'Redwood', patches: 1, minutes: 0.5, crops: [crop('Redwood', 90, 22680, 6400, 'Redwood sapling', [['Dragonfruit', 6]])] },
]

// Every item a run buys or sells, so the site fetches their prices (see utils/priceNames.js). Compost goes on every patch, one bucket each.
export const COMPOST_WORST = 'Ultracompost'
export const COMPOST_BEST = 'Supercompost'
// Herbs a patch gives with ultracompost, at the worst and best: 8.8 unprotected on average, 9.5 with the Farming cape and magic secateurs (wiki, Herb patch and Herb yield).
export const HERB_YIELD = { worst: 8.8, best: 9.5 }
export const FARM_ITEMS = [...new Set([COMPOST_WORST, COMPOST_BEST, ...FARM_PATCHES.flatMap((p) => p.crops.flatMap((c) => [c.seed, ...c.pay.map((x) => x[0]), ...c.out.map((x) => x[0])]))])]

// How many runs a day of each kind the planner assumes until the player says otherwise (a run each of herbs, trees and fruit trees, the
// slow patches when they are ready).
export const DEFAULT_RUNS = { herb: 1, tree: 1, fruit: 1, hardwood: 0.2, calquat: 0.5, celastrus: 0.5, redwood: 0.2 }

// The choices for how often a kind of patch is run, as runs a day.
export const RUN_CHOICES = [
  { value: 0, label: 'Not at all' },
  { value: 1 / 7, label: 'Once a week' },
  { value: 0.2, label: 'Every 5 days' },
  { value: 1 / 3, label: 'Every 3 days' },
  { value: 0.5, label: 'Every other day' },
  { value: 1, label: 'Once a day' },
  { value: 2, label: 'Twice a day' },
  { value: 3, label: '3 times a day' },
  { value: 4, label: '4 times a day' },
  { value: 6, label: '6 times a day' },
]
// The most runs a day any crop allows (herbs take 80 minutes to grow), so no setting goes above it.
export const MAX_RUNS_PER_DAY = 18
