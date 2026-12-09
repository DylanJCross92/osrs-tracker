// The Runecraft guide: where to craft runes, from the first altars to wrath runes, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements all come from the planner's own numbers. `requirements` on a spot is what getting in needs and is added to each way trained there.
// Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js). `also` are ways to craft with no place on the map yet.
export const RUNECRAFT_GUIDE = {
  skill: 'Runecraft',
  slug: 'runecraft',
  noun: 'altar',
  accent: '#e07fa8',
  short: 'Every altar and rune route, and the best at your level.',
  title: 'Runecraft map',
  seoTitle: 'OSRS Runecraft Map: Every Altar and the Best Runes at Your Level',
  seoDescription: 'Every OSRS Runecraft altar on one map: levels, requirements and XP per hour, with the best runes to craft at your level.',
  lead: 'Every Runecraft altar on one map: which ones you can use now, what each gives at your level, and where the next one is.',
  spots: [
    { id: 'air-altar', name: 'Air altar', region: 'Asgarnia', x: 2985, y: 3290, methodIds: ['runecraft-early'], reach: ['Ring of the elements'], note: 'South of Falador. An air talisman or tiara opens the ruins.' },
    { id: 'water-altar', name: 'Water altar', region: 'Misthalin', x: 3185, y: 3165, methodIds: ['runecraft-early'], reach: [], note: 'In Lumbridge Swamp. A water talisman or tiara opens the ruins.' },
    { id: 'earth-altar', name: 'Earth altar', region: 'Misthalin', x: 3306, y: 3474, methodIds: ['runecraft-early'], reach: [], note: 'North-east of Varrock, near the Lumber Yard. An earth talisman or tiara opens the ruins.' },
    { id: 'fire-altar', name: 'Fire altar', region: 'Kharidian Desert', x: 3312, y: 3255, methodIds: ['runecraft-early', 'runecraft-lava'], reach: [], note: 'Outside the Emir\'s Arena, north-east of Al Kharid. Lava runes need 23 Runecraft: earth talisman here, or fire talisman at the Earth altar.' },
    { id: 'wizards-tower', name: 'Temple of the Eye', region: 'Misthalin', x: 3108, y: 3160, methodIds: ['runecraft-gotr'], reach: ['Amulet of the Eye', 'Necklace of passage to the Wizards\' Tower', 'Fairy ring DIS'], note: 'Guardians of the Rift. The portal is in the basement of the Wizards\' Tower.' },
    { id: 'ourania', name: 'Ourania Altar', region: 'Kandarin', x: 2452, y: 3232, methodIds: ['runecraft-ourania', 'runecraft-daeyalt-ourania'], reach: ['Ourania Teleport', 'Spirit tree to the Battlefield, then walk south-west', 'Ardougne Teleport'], note: 'No talisman needed. Bring pure or daeyalt essence. Daeyalt essence comes from the mine under Darkmeyer.' },
    { id: 'abyss', name: 'The Abyss', region: 'Wilderness', x: 3106, y: 3556, methodIds: ['runecraft-nature', 'runecraft-nature-double', 'runecraft-nature-cape'], reach: [], note: 'The Mage of Zamorak, just above Edgeville, takes you in. You can be attacked and you can lose your items.' },
    { id: 'blood-altar', name: 'Blood altar', region: 'Kourend', x: 1720, y: 3825, methodIds: ['runecraft-blood'], reach: [], note: 'South of the Dark Altar. Needs 77 Runecraft, and dark essence fragments from dense essence.' },
    { id: 'soul-altar', name: 'Soul altar', region: 'Kourend', x: 1815, y: 3855, methodIds: ['runecraft-soul'], reach: ['Fairy ring CIS', 'Lovakengj minecart network'], note: 'East of the dense essence mine. No talisman is needed.' },
    { id: 'astral-altar', name: 'Astral altar', region: 'Lunar Isle', x: 2150, y: 3865, methodIds: ['runecraft-astral-double'], reach: [], note: 'South-east end of Lunar Isle. Needs Lunar Diplomacy.' },
    { id: 'law-altar', name: 'Law altar', region: 'Entrana', x: 2858, y: 3378, methodIds: ['runecraft-law-double'], reach: [], note: 'Northern part of Entrana, where you cannot carry weapons or armour. Needs Troll Stronghold.' },
    { id: 'wrath-altar', name: 'Wrath altar', region: 'Kandarin', x: 2460, y: 2840, methodIds: ['runecraft-wrath'], reach: [], note: 'South of the Myths\' Guild, through Corsair Cove Dungeon. Chromatic dragons guard the tunnel.' },
  ],
  also: [
    { name: 'Talisman tiaras', region: 'Any altar', methodIds: ['runecraft-tiaras'] },
    { name: 'Double cosmic runes', region: 'Zanaris', methodIds: ['runecraft-cosmic-double'] },
    { name: 'Aether runes', region: 'Zanaris', methodIds: ['runecraft-aether'] },
  ],
  routes: [],
  tips: [],
}
