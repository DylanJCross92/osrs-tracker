// The Mining guide: where to mine, from the first copper to amethyst, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements all come from the planner's own numbers. `requirements` on a spot is what getting in needs (a guild) and is added to each way trained there.
// Spots are in the order to prefer them when two give the same xp. Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js).
// Underground mines are placed at the way in. `also` are ways to mine with no place on the map yet.
export const MINING_GUIDE = {
  skill: 'Mining',
  slug: 'mining',
  noun: 'spot',
  accent: '#d8a45b',
  short: 'Every mine, and the best one at your level.',
  title: 'Mining map',
  seoTitle: 'OSRS Mining Map: Every Mine and What It Needs',
  seoDescription: 'Every OSRS Mining spot on one map: levels, requirements and XP per hour, with the best mine you can use at your level.',
  lead: 'Every Mining spot on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'lumbridge-swamp', name: 'Lumbridge Swamp mine', region: 'Misthalin', x: 3230, y: 3148, methodIds: ['mining-early'], reach: ['Lumbridge Teleport, then walk south-east'], note: 'Copper and tin, and quieter than the mines near Varrock.' },
    { id: 'al-kharid', name: 'Al Kharid mine', region: 'Kharidian Desert', x: 3300, y: 3300, methodIds: ['mining-iron'], reach: ['Ring of dueling to the Duel Arena, then run north'], note: 'A triangle of three iron rocks to power-mine, with the Al Kharid bank a short run away.' },
    { id: 'legends-guild', name: 'Legends\' Guild mine', region: 'Kandarin', x: 2730, y: 3373, requirements: 'Legends\' Quest', methodIds: ['mining-iron'], reach: ['Ardougne Teleport, then walk north'], note: 'The best iron spot: a triangle of three rocks and a four-rock spot for tick manipulation.' },
    { id: 'mining-guild', name: 'Mining Guild', region: 'Asgarnia', x: 3021, y: 3339, requirements: '60 Mining', methodIds: ['mining-guild-iron', 'mining-amethyst'], reach: ['Skills necklace', 'Falador Teleport, then walk east'], note: 'Iron with respawn time halved beside a bank chest, and amethyst for 92 Mining. Needs 60 Mining to go in (a potion or stew boost counts).' },
    { id: 'motherlode', name: 'Motherlode Mine', region: 'Asgarnia', x: 3059, y: 3376, methodIds: ['mining-motherlode'], reach: ['Falador Teleport, then walk east', 'Skills necklace to the Mining Guild, then walk'], note: 'A bank chest and the ore hopper are close, so there is little walking.' },
    { id: 'shilo', name: 'Shilo Village gem mine', region: 'Karamja', x: 2825, y: 2999, methodIds: ['mining-gems', 'mining-gems-3t'], reach: [], note: 'Underground gem rocks with a bank deposit box close. Needs the Medium Karamja Diary.' },
    { id: 'blast-mine', name: 'Blast Mine', region: 'Kourend', x: 1488, y: 3875, methodIds: ['mining-blast'], reach: ['Run north from the Lovakengj minecart station'], note: 'Bring a chisel, a tinderbox and dynamite. Bank chests are in the area.' },
    { id: 'quarry', name: 'Desert Quarry', region: 'Kharidian Desert', x: 3173, y: 2913, methodIds: ['mining-granite-3t'], reach: [], note: 'Granite for tick manipulation. The desert heat needs water or protection.' },
    { id: 'volcanic', name: 'Volcanic Mine', region: 'Fossil Island', x: 3815, y: 3810, methodIds: ['mining-volcanic'], reach: ['Volcanic mine teleport'], note: 'A bank chest in the lobby. Each entry costs 30 numulite.' },
    { id: 'cam-torum', name: 'Cam Torum Mine', region: 'Varlamore', x: 1437, y: 3118, methodIds: ['mining-calcified'], reach: [], note: 'Calcified rocks, with no bank close by.' },
  ],
  also: [
    { name: 'Zalcano', region: 'Tirannwn', methodIds: ['mining-zalcano'] },
    { name: 'Chasm of Fire', region: 'Kourend', methodIds: ['mining-shale'] },
    { name: 'Crashed stars', region: 'Gielinor', methodIds: ['mining-crashed-star'] },
    { name: 'Charred Island', region: 'Sailing', methodIds: ['mining-rubium'] },
    { name: 'Deepfin Mine', region: 'Sailing', methodIds: ['mining-lead'] },
  ],
  routes: [],
  tips: [],
}
