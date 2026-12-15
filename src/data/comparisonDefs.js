// The pairs of training methods that have a comparison page (/vs/motherlode-mine-vs-crashed-stars). Plain data, so the method pages can
// link to them without pulling in the comparison engine (data/comparisons.js).
//
// A side is one method or a group of them: a group is compared by its best member at each level (Sepulchre's five floors, the Chaos Altar's
// bones and dragon bones). `ids` are training method ids from data/trainingMethods.js. `note` is written by hand: when to pick which, using
// only what the catalog and the wiki say. A comparison with no note does not ship (a test fails): the computed figures alone would make every
// pair the same page with different numbers.
export const VS_PATH = '/vs'

export const COMPARISON_DEFS = [
  {
    slug: 'motherlode-mine-vs-crashed-stars',
    skill: 'Mining',
    a: { name: 'Motherlode Mine', ids: ['mining-motherlode'] },
    b: { name: 'Crashed stars', ids: ['mining-crashed-star'] },
    note: 'Motherlode Mine is a steady, low-effort grind whose XP and profit both rise with your level, because rarer ore turns up. Crashed stars is about as hands-off as mining gets, but only while a star is down, and our figures give it no gp. Pick stars when one is up and you want to do something else at the same time; pick Motherlode when you want XP and gp you can plan around.',
  },
  {
    slug: 'chaos-altar-vs-gilded-altar',
    skill: 'Prayer',
    a: { name: 'Chaos Altar', ids: ['prayer-chaos', 'prayer-chaos-dragon'] },
    b: { name: 'Gilded Altar', ids: ['prayer-dragon', 'prayer-superior'] },
    note: 'The Chaos Altar is in the Wilderness: half of the bones you offer there are saved, which keeps the cost down, but it needs Wilderness access and the dragon bones version carries player-killer risk. A Gilded Altar in your player-owned house is faster and stays out of the Wilderness, but it needs the house and the altar and is by far the more expensive way to train. Pick the Chaos Altar to save gp, the Gilded Altar to save time.',
  },
  {
    slug: 'blessed-bone-shards-vs-dragon-bones',
    skill: 'Prayer',
    a: { name: 'Blessed bone shards', ids: ['prayer-libation'] },
    b: { name: 'Dragon bones', ids: ['prayer-dragon'] },
    note: 'Dragon bones at a Gilded Altar are the fastest Prayer XP from level 1 until superior dragon bones at 70, and very expensive. Blessed bone shards at the libation bowl start at level 30; the figure here counts the time it takes to bless and chisel dragon bones into shards, and with shards already made it is about twice as fast. Pick shards when you want Prayer XP without a player-owned house altar; pick dragon bones when you already have one.',
  },
  {
    slug: '3-tick-granite-vs-gem-rocks',
    skill: 'Mining',
    a: { name: '3-tick granite', ids: ['mining-granite-3t'] },
    b: { name: 'Gem rocks', ids: ['mining-gems', 'mining-gems-3t'] },
    note: 'The two are close on XP an hour at every level they share, so the choice comes down to gp and setup. Both are high-effort methods. Gem rocks come out well ahead on gp, where our figures only have granite breaking even, and they open five levels earlier; the rate shown for them is the 3-tick version, which needs tick manipulation. Granite needs swamp tar, a clean herb and a Desert Quarry visit. Pick gem rocks if you want gp alongside the XP; pick granite if you have the supplies and only want the XP.',
  },
  {
    slug: 'rooftop-courses-vs-hallowed-sepulchre',
    skill: 'Agility',
    a: { name: 'Rooftop courses', ids: ['agility-draynor', 'agility-al-kharid', 'agility-varrock', 'agility-canifis', 'agility-falador', 'agility-seers', 'agility-pollnivneach', 'agility-rellekka', 'agility-ardougne'] },
    b: { name: 'Hallowed Sepulchre', ids: ['agility-sepulchre', 'agility-sepulchre-3', 'agility-sepulchre-4', 'agility-sepulchre-5'] },
    note: 'Rooftop courses are medium effort and open from level 10 with no access requirement, but each course only covers a ten-level band, so you move to a new one as you level. The Hallowed Sepulchre is high effort and needs access to it, and it opens at level 52. It pulls clearly ahead from the 70s on XP an hour, and from level 77 it shows a profit where rooftops only break even. Pick rooftops while you are below 52, or when you want a calmer click rate; pick the Sepulchre once you can climb its floors.',
  },
  {
    slug: 'guardians-of-the-rift-vs-abyss-runecrafting',
    skill: 'Runecraft',
    a: { name: 'Guardians of the Rift', ids: ['runecraft-gotr'] },
    b: { name: 'Abyss nature runes', ids: ['runecraft-nature', 'runecraft-nature-double'] },
    note: 'Guardians of the Rift is medium effort and needs the Temple of the Eye; Abyss nature runes are high effort. The Abyss is ahead only in the first few levels they share, where its steady rate beats Guardians of the Rift. After that Guardians of the Rift is faster on XP and, apart from a stretch from level 91 where double nature runes come close, earns more gp. Pick Guardians of the Rift for almost everything from level 50 up; pick the Abyss only for those first levels, or if you cannot reach the Temple of the Eye.',
  },
  {
    slug: 'blood-runes-vs-nature-runes',
    skill: 'Runecraft',
    a: { name: 'Blood runes', ids: ['runecraft-blood'] },
    b: { name: 'Nature runes', ids: ['runecraft-nature', 'runecraft-nature-double'] },
    note: 'Blood runes are low effort and need 38 Mining and 38 Crafting. Nature runes in the Abyss are high effort with no stated requirement and open at level 44, long before blood runes at 77. Across the levels they share, blood runes give more XP an hour with far less clicking, and more gp until double nature runes open at level 91, when nature runes pull ahead on gp. Pick blood runes for XP and a relaxed session once you are 77; pick nature runes before then, or from 91 if gp matters most.',
  },
  {
    slug: 'barbarian-fishing-vs-tempoross',
    skill: 'Fishing',
    a: { name: 'Barbarian fishing', ids: ['fishing-barbarian', 'fishing-barbarian-3t'] },
    b: { name: 'Tempoross', ids: ['fishing-tempoross'] },
    note: 'Barbarian fishing needs Barbarian Training and, for its faster version, a barbarian rod and tick manipulation; our figures only have it breaking even. Tempoross is low effort, has no requirement, opens at level 35 and is the one that makes a profit. Tempoross is the quicker of the two at the start of the range, but from the late 50s on the 3-tick barbarian method is much faster on XP. Pick Tempoross for gp and an easy session; pick barbarian fishing when XP matters most and you can tick-manipulate.',
  },
  {
    slug: 'gemstone-crab-vs-rock-crabs',
    skill: 'Attack',
    a: { name: 'Gemstone crab', ids: ['attack-gemstone-crab', 'attack-gemstone-crab-mid'] },
    b: { name: 'Rock and ammonite crabs', ids: ['attack-crabs'] },
    note: 'Both are AFK and give the same figures for Attack, Strength and Defence, so this page covers all three. The Gemstone crab is faster at every level they share and has better gear tiers as you improve, but it needs Children of the Sun and does not open until level 30. Rock and ammonite crabs have no requirement and work from level 1, but are slower. Neither makes or costs gp in our figures. Pick crabs at the start; pick the Gemstone crab from level 30 once you have the quest, for noticeably more XP for the same effort.',
  },
  {
    slug: 'scurrius-vs-sulphur-naguas',
    skill: 'Strength',
    a: { name: 'Scurrius', ids: ['strength-scurrius'] },
    b: { name: 'Sulphur naguas', ids: ['strength-sulphur-naguas'] },
    note: 'Scurrius is a high-effort boss fight that costs supplies, so its gp figure is negative; it is the faster of the two for the levels they share but stops at level 75. Sulphur naguas are medium effort, profitable and last to level 99, though they need part of Perilous Moons and 43 Prayer. Scurrius needs 40 Prayer and a bone mace. Pick Scurrius if you want the most XP an hour and can afford the supplies; pick the naguas if you want profit, less effort, or somewhere to keep training past level 75.',
  },
  {
    slug: 'hunters-rumours-vs-black-chinchompas',
    skill: 'Hunter',
    a: { name: 'Hunters\' Rumours', ids: ['hunter-rumours'] },
    b: { name: 'Black chinchompas', ids: ['hunter-black-chins'] },
    note: "The two are close on XP an hour and trade the lead as you level, so the real difference is effort and access. Hunters' Rumours are low effort and need Hunter Guild access, but our figures give them no gp. Black chinchompas are medium effort, need Wilderness access and carry the risk that comes with it, and they are the profitable one. Pick the Rumours for relaxed XP in safety; pick black chinchompas when you want gp as well and are happy to hunt in the Wilderness.",
  },
  {
    slug: 'sulliuscep-vs-teak-trees',
    skill: 'Woodcutting',
    a: { name: 'Sulliuscep', ids: ['woodcutting-sulliuscep'] },
    b: { name: 'Teak trees', ids: ['woodcutting-teak', 'woodcutting-teak-2t', 'woodcutting-teak-15t'] },
    note: 'Sulliuscep is low effort and needs Bone Voyage, and our figures give it no gp. At the levels both cover, the only teak methods in our catalog are the tick-manipulated ones, which are high effort and cost a little gp, but they roughly double the XP an hour. Pick the Sulliuscep for a relaxed session where you are not watching the screen; pick teaks when you can tick-manipulate and want the fastest route to level 99.',
  },
  {
    slug: 'wintertodt-vs-burning-logs',
    skill: 'Firemaking',
    a: { name: 'Wintertodt', ids: ['firemaking-wintertodt'] },
    b: { name: 'Burning logs', ids: ['firemaking-burn-45', 'firemaking-burn-75', 'firemaking-burn-90'] },
    note: 'Burning logs are the faster XP, and much faster at the top end, but they are high effort and use up the logs, so the cost grows into the hundreds of thousands to over a million gp an hour. Wintertodt is low effort and makes a small profit, so you are paid, rather than paying, to level, at a lower XP rate. Neither has a stated requirement. Pick Wintertodt for steady Firemaking with no cost; pick burning logs when you want to level as quickly as possible and can afford the logs.',
  },
  {
    slug: 'mahogany-homes-vs-oak-larders',
    skill: 'Construction',
    a: { name: 'Mahogany Homes', ids: ['construction-mahogany-beginner', 'construction-mahogany-novice', 'construction-mahogany-adept', 'construction-mahogany-homes'] },
    b: { name: 'Oak larders', ids: ['construction-oak-larders'] },
    note: 'Oak larders give several times the XP an hour of Mahogany Homes, but they are far more expensive: our figures put them in the millions of gp an hour against a few hundred thousand for Mahogany Homes. Both are medium effort. Mahogany Homes also gives you contracts to work through and needs a player-owned house. Pick oak larders if you can afford the planks and want to level quickly; pick Mahogany Homes to keep the cost down.',
  },
  {
    slug: 'mahogany-homes-vs-mahogany-tables',
    skill: 'Construction',
    a: { name: 'Mahogany Homes', ids: ['construction-mahogany-beginner', 'construction-mahogany-novice', 'construction-mahogany-adept', 'construction-mahogany-homes'] },
    b: { name: 'Mahogany tables', ids: ['construction-mahogany-tables'] },
    note: 'Mahogany tables give roughly four to five times the XP an hour of Mahogany Homes over the levels they share, but at around ten million gp an hour against a few hundred thousand for Mahogany Homes. Both are medium effort. Mahogany Homes also works for every Construction level from 1, and tables open at 52. Pick Mahogany tables if you have the gp and want to level quickly; pick Mahogany Homes if you want to cut costs and are willing to spend more time on it.',
  },
]

export const comparisonDef = (slug) => COMPARISON_DEFS.find((c) => c.slug === String(slug || '').toLowerCase()) || null
export const comparisonPath = (slug) => `${VS_PATH}/${slug}`
/** The comparisons a method is part of, for the "Compare with" line on its page: [{ slug, path, name, other }]. */
export function comparisonsForMethod(id) {
  const out = []
  for (const c of COMPARISON_DEFS) {
    const inA = c.a.ids.includes(id)
    const inB = c.b.ids.includes(id)
    if (inA || inB) out.push({ slug: c.slug, path: comparisonPath(c.slug), name: `${c.a.name} vs ${c.b.name}`, other: inA ? c.b.name : c.a.name })
  }
  return out
}
