// The Woodcutting guide: where to chop each kind of tree, from the first regular tree to redwoods, and what each place needs.
//
// Like the Agility guide, each spot names the catalog methods trained there (`methodIds`, in data/trainingMethods.js), so xp an hour, gp an hour, levels and
// requirements come from the planner's own numbers. `requirements` on a spot is what getting in needs (a guild) and is added to each way trained there.
// Spots are in the order to prefer them when two give the same xp. Positions are read off the OSRS Wiki world map by eye (see data/guides/baseMap.js).
// `also` are trees with no place on the map yet.
export const WOODCUTTING_GUIDE = {
  skill: 'Woodcutting',
  slug: 'woodcutting',
  noun: 'spot',
  accent: '#c58a5b',
  short: 'Every tree, and where to chop it at your level.',
  title: 'Woodcutting map',
  seoTitle: 'OSRS Woodcutting Map: Where to Chop Every Tree',
  seoDescription: 'Every OSRS Woodcutting spot on one map: which trees grow where, what each needs and XP per hour, with the best place at your level.',
  lead: 'Every Woodcutting spot on one map: which ones you can use now, what each gives at your level, and where the next tree is.',
  spots: [
    { id: 'woodcutting-guild', name: 'Woodcutting Guild', region: 'Kourend', x: 1660, y: 3505, requirements: '60 Woodcutting', methodIds: ['woodcutting-willow', 'woodcutting-maple', 'woodcutting-yew', 'woodcutting-magic', 'woodcutting-redwood'], reach: ['Skills necklace'], note: 'Willows, maples, yews and magic trees with a +7 level boost and a bank chest, and redwoods up the ladders west of the magic trees. Needs 60 Woodcutting to go in.' },
    { id: 'lumbridge', name: 'Lumbridge', region: 'Misthalin', x: 3203, y: 3243, methodIds: ['woodcutting-early'], reach: ['Lumbridge Teleport'], note: 'Regular trees near the castle. Almost any town has some close to a bank.' },
    { id: 'seers', name: 'Seers\' Village', region: 'Kandarin', x: 2722, y: 3475, methodIds: ['woodcutting-oak', 'woodcutting-willow', 'woodcutting-maple', 'woodcutting-yew'], reach: ['Camelot Teleport, then walk west'], note: 'Oaks south of the bank, willows to the north-west, maples by the bank and a row of yews south of the flax field, with Catherby\'s bank to the east.' },
    { id: 'draynor', name: 'Draynor Village', region: 'Misthalin', x: 3087, y: 3235, methodIds: ['woodcutting-willow'], reach: ['Amulet of glory to Draynor Village'], note: 'Five willows south of the bank. Dark wizards nearby are aggressive.' },
    { id: 'varrock-palace', name: 'Varrock Palace', region: 'Misthalin', x: 3207, y: 3499, methodIds: ['woodcutting-yew'], reach: ['Varrock Teleport, then walk north'], note: 'Three yews behind the palace, with the Grand Exchange close.' },
    { id: 'castle-wars', name: 'Castle Wars', region: 'Kandarin', x: 2440, y: 3090, methodIds: ['woodcutting-oak', 'woodcutting-achey'], reach: ['Ring of dueling to Castle Wars'], note: 'Many oaks outside the lobby, close to a bank. Achey trees grow nearby, with no bank.' },
    { id: 'tree-gnome-stronghold', name: 'Tree Gnome Stronghold', region: 'Kandarin', x: 2467, y: 3437, methodIds: ['woodcutting-oak'], reach: ['Spirit tree'], note: 'Several oaks, fairly close to a bank.' },
    { id: 'hosidius', name: 'Hosidius', region: 'Kourend', x: 1760, y: 3510, methodIds: ['woodcutting-oak', 'woodcutting-maple', 'woodcutting-magic'], reach: [], note: 'Oaks a few tiles from a deposit box, twelve maples in front of Watson\'s house, and two magic trees north of the Xeric\'s Glade teleport.' },
    { id: 'hardwood-grove', name: 'Hardwood Grove', region: 'Karamja', x: 2822, y: 3086, methodIds: ['woodcutting-teak', 'woodcutting-mahogany'], reach: [], note: 'Teak and mahogany on Tai Bwo Wannai, for a fee of trading sticks.' },
    { id: 'fossil-island', name: 'Fossil Island hardwood', region: 'Fossil Island', x: 3705, y: 3836, requirements: 'Bone Voyage', methodIds: ['woodcutting-teak', 'woodcutting-teak-15t', 'woodcutting-mahogany'], reach: ['Digsite pendant'], note: 'Hardwood patches with a bank very close. Teak planted here can be chopped on the 1.5 tick method.' },
    { id: 'ape-atoll', name: 'Ape Atoll', region: 'Ape Atoll', x: 2755, y: 2745, methodIds: ['woodcutting-teak', 'woodcutting-teak-2t'], reach: [], note: 'Teaks on the south-east side. Birds lure aggression for 2-tick chopping, and jungle spiders poison.' },
    { id: 'neitiznot', name: 'Neitiznot', region: 'Fremennik', x: 2326, y: 3805, methodIds: ['woodcutting-arctic-pine'], reach: [], note: 'Arctic pines by the yaks, with no bank close by.' },
    { id: 'darkmeyer', name: 'Darkmeyer', region: 'Morytania', x: 3598, y: 3368, methodIds: ['woodcutting-blisterwood'], reach: [], note: 'The blisterwood tree never depletes, with a bank close.' },
    { id: 'tar-swamp', name: 'Tar Swamp', region: 'Fossil Island', x: 3690, y: 3775, methodIds: ['woodcutting-sulliuscep'], reach: [], note: 'Sulliuscep growing from the swamp. World 321 is set aside for it.' },
  ],
  also: [
    { name: 'Sacred Grove', region: 'Sailing', methodIds: ['woodcutting-camphor'] },
    { name: 'Sunbleak Island', region: 'Sailing', methodIds: ['woodcutting-ironwood'] },
    { name: 'Drumstick Isle', region: 'Sailing', methodIds: ['woodcutting-rosewood'] },
    { name: 'Vampyrium', region: 'Varlamore', methodIds: ['woodcutting-bloodwood'] },
  ],
  routes: [],
  tips: [],
}
