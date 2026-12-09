// The Farming guide: every place a farming run can go, what it grows, what it needs and how to get there.
//
// Read off the OSRS Wiki's Herb patch, Tree patch, Fruit tree patch and Special patches pages (checked December 2026), and only where the wiki says it:
//   x, y          where it is on the world map, by eye (the wiki gives no coordinates), see data/guides/baseMap.js
//   patches       the patches there, by kind (the ids in data/farmingRuns.js): { herb: 1, tree: 1 }
//   requirements  what has to be done to use it, as plain text the planner already understands (levels, quests, diaries)
//   reach         ways to get there that the wiki lists, best first (a few, not all)
//   note          anything else worth knowing, such as an optional shortcut
// `also` are patches that have no place on the map yet (their position has not been checked): they still count towards the totals the wiki gives.
//
// The routes are an order worked out by hand, by where things are: a sensible way round, not a proven fastest.
export const FARMING_GUIDE = {
  skill: 'Farming',
  slug: 'farming',
  title: 'Farming run map',
  seoTitle: 'OSRS Farming Map: Every Patch and Best Run Order',
  seoDescription: 'Every OSRS herb, tree, fruit tree and special farming patch on one map, with what each needs, how to get there and a sensible farm run order.',
  accent: '#79c45a',
  short: 'Herb, tree and fruit tree patches, and the runs to do them in.',
  lead: 'Every herb, tree, fruit tree and special patch on one map: which ones your account can use, what each grows at your level, and a sensible order to run them in.',
  spots: [
    { id: 'falador', name: 'Falador', region: 'Asgarnia', x: 3030, y: 3340, patches: { herb: 1, tree: 1 }, reach: ['Falador Teleport', 'Ring of wealth to Falador Park', 'Explorer\'s ring 2 or better (herb patch)'], note: 'The herb patch is south of the city and the tree patch is in the park, a short walk apart.' },
    { id: 'catherby', name: 'Catherby', region: 'Kandarin', x: 2830, y: 3450, patches: { herb: 1, fruit: 1 }, reach: ['Catherby Teleport', 'Camelot Teleport, then run east', 'Charter ship to Catherby'], note: 'The herb patch is north of the town and the fruit tree patch east of it.' },
    { id: 'ardougne', name: 'Ardougne', region: 'Kandarin', x: 2670, y: 3374, patches: { herb: 1 }, reach: ['Ardougne Teleport', 'Ardougne cloak 2 or better', 'Fairy ring BLR'] },
    { id: 'port-phasmatys', name: 'Port Phasmatys', region: 'Morytania', x: 3605, y: 3530, patches: { herb: 1 }, requirements: 'Priest in Peril', reach: ['Ectophial', 'Fairy ring ALQ', 'Charter ship to Port Phasmatys'] },
    { id: 'hosidius', name: 'Hosidius', region: 'Kourend', x: 1739, y: 3553, patches: { herb: 1 }, reach: ['Xeric\'s talisman to Xeric\'s Glade', 'Hosidius house portal', 'Spirit tree to Hosidius', 'Fairy ring AKR, then run west'], note: 'A river-jump shortcut near the patch needs 45 Agility, but it is not required.' },
    { id: 'farming-guild', name: 'Farming Guild', region: 'Kourend', x: 1250, y: 3726, patches: { herb: 1, tree: 1, fruit: 1, celastrus: 1, redwood: 1 }, requirements: '65 Farming', reach: ['Farming cape teleport', 'Skills necklace', 'Spirit tree planted in the guild', 'Fairy ring CIR, then run south-west'], note: 'The guild holds one of everything. The fruit tree and celastrus patches are in the upper area, which needs 85 Farming.' },
    { id: 'troll-stronghold', name: 'Troll Stronghold', region: 'Asgarnia', x: 2828, y: 3694, patches: { herb: 1 }, requirements: 'My Arm\'s Big Adventure', reach: ['Stony basalt teleport', 'Trollheim Teleport, then run west'], note: 'On the roof. A shortcut needs 73 Agility; without it, take the ladder inside the stronghold.' },
    { id: 'harmony-island', name: 'Harmony Island', region: 'Morytania', x: 3790, y: 2850, patches: { herb: 1 }, requirements: 'Elite Morytania Diary', reach: ['Harmony Island Teleport', 'Mos Le\'Harmless teleport scroll'] },
    { id: 'weiss', name: 'Weiss', region: 'Fremennik', x: 2848, y: 3934, patches: { herb: 1 }, requirements: 'Making Friends with My Arm', reach: ['Icy basalt', 'Fairy ring DKS, then Larry\'s boat and run west'] },
    { id: 'ortus-farm', name: 'Ortus Farm', region: 'Varlamore', x: 1585, y: 3075, patches: { herb: 1 }, requirements: 'Children of the Sun', reach: ['Quetzal whistle to the Hunter Guild, then run north', 'Fairy ring AJP, then run north-west'] },
    { id: 'lumbridge', name: 'Lumbridge', region: 'Misthalin', x: 3193, y: 3231, patches: { tree: 1 }, reach: ['Lumbridge Teleport'] },
    { id: 'varrock', name: 'Varrock', region: 'Misthalin', x: 3226, y: 3457, patches: { tree: 1 }, reach: ['Varrock Teleport', 'Ring of wealth to the Grand Exchange'] },
    { id: 'taverley', name: 'Taverley', region: 'Asgarnia', x: 2936, y: 3438, patches: { tree: 1 }, reach: ['Taverley house portal', 'Games necklace to Burthorpe'], note: 'A shortcut from Falador needs 66 Agility, but it is not required.' },
    { id: 'gnome-stronghold', name: 'Tree Gnome Stronghold', region: 'Kandarin', x: 2436, y: 3417, patches: { tree: 1, fruit: 1 }, reach: ['Spirit tree', 'Gnome glider', 'Necklace of passage to the Outpost, then run north-east'] },
    { id: 'tree-gnome-village', name: 'Tree Gnome Village', region: 'Kandarin', x: 2490, y: 3180, patches: { fruit: 1 }, reach: ['Spirit tree to Tree Gnome Village, then follow Elkoy out', 'Fairy ring CIQ'] },
    { id: 'brimhaven', name: 'Brimhaven', region: 'Karamja', x: 2764, y: 3212, patches: { fruit: 1 }, reach: ['Brimhaven house portal', 'Ardougne Teleport, then take the boat', 'Fairy ring BJR'] },
    { id: 'lletya', name: 'Lletya', region: 'Tirannwn', x: 2347, y: 3162, patches: { fruit: 1 }, reach: ['Teleport crystal'] },
    { id: 'fossil-island', name: 'Fossil Island', region: 'Misthalin', x: 3715, y: 3835, patches: { hardwood: 3 }, reach: ['Digsite pendant to the Digsite, then the barge', 'Digsite pendant to the House on the Hill, then cross the bridge'], note: 'Three hardwood patches in the Mushroom Forest.' },
    { id: 'tai-bwo-wannai', name: 'Tai Bwo Wannai', region: 'Karamja', x: 2800, y: 3084, patches: { calquat: 1 }, reach: ['Tai Bwo Wannai teleport', 'Brimhaven house portal', 'Fairy ring CKR'] },
  ],
  also: [
    { name: 'Nemus Retreat', region: 'Varlamore', patches: { tree: 1 }, reach: ['Pendant of Ates to Nemus Retreat, then run north'] },
    { name: 'Kastori', region: 'Varlamore', patches: { fruit: 1, calquat: 1 }, reach: ['Pendant of Ates to Kastori, then run south-west'] },
    { name: 'Locus Oasis', region: 'Varlamore', patches: { hardwood: 1 }, requirements: 'The Ribbiting Tale of a Lily Pad Labour Dispute', reach: ['Fairy ring AJP, then run south-east'] },
    { name: 'Anglers\' Retreat', region: 'Sailing', patches: { hardwood: 1 }, requirements: '51 Sailing', reach: ['Rowboat from Corsair Cove'] },
    { name: 'The Summer Shore', region: 'Tortugan coast', patches: { calquat: 1 }, requirements: 'Troubled Tortugans (partial)', reach: ['Fairy ring CJQ, then run south-west'] },
  ],
  routes: [
    { id: 'full', name: 'Everything', short: 'Every patch you can use', blurb: 'Every patch the standard run does, plus the further ones your account can use.', stops: ['farming-guild', 'hosidius', 'lumbridge', 'varrock', 'falador', 'taverley', 'catherby', 'ardougne', 'gnome-stronghold', 'tree-gnome-village', 'brimhaven', 'lletya', 'port-phasmatys', 'troll-stronghold', 'weiss', 'harmony-island', 'ortus-farm'] },
    { id: 'standard', name: 'Herbs and trees', short: 'The everyday run', blurb: 'The everyday run: herbs, trees and fruit trees, from Lumbridge round to the Gnome Stronghold.', stops: ['lumbridge', 'varrock', 'falador', 'taverley', 'catherby', 'ardougne', 'gnome-stronghold'] },
    { id: 'herbs', name: 'Herbs', short: 'A quick herb loop', blurb: 'The quick one: the herb patches that are easy to reach, in a loop.', stops: ['falador', 'catherby', 'ardougne', 'port-phasmatys'] },
    { id: 'long', name: 'Slow growers', short: 'Every few days', blurb: 'Hardwood trees, calquat, celastrus and redwood take days to grow, so run these now and then.', stops: ['fossil-island', 'tai-bwo-wannai', 'farming-guild'] },
  ],
  tips: [],
}
