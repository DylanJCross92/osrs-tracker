// How to get the areas, guilds, spells and other unlocks a training method needs, in a sentence or two, so the planner can say what
// getting one takes instead of just naming it. Keyed by the requirement id src/data/methodRequirements.js makes ("unlock:zeah-access").
// Every line was read off the OSRS Wiki page named in `url` (checked 28 Nov 2026); where the wiki states no requirement the line says so.
// Quests that open an unlock are in data/requirementQuests.js and are listed beside this text.
const W = 'https://oldschool.runescape.wiki/w/'
const info = (how, page) => ({ how, url: W + page })

export const UNLOCK_INFO = {
  'unlock:zeah-access': info('Sail from Port Sarim with Veos. The wiki lists no level or quest requirement for getting there.', 'Great_Kourend'),
  'unlock:mining-guild-access': info('60 Mining (a boost counts).', 'Mining_Guild'),
  'unlock:woodcutting-guild-access': info('60 Woodcutting (a boost counts).', 'Woodcutting_Guild'),
  'unlock:fishing-guild-access': info('68 Fishing (a boost counts). Members only.', 'Fishing_Guild'),
  'unlock:fishing-guild': info('68 Fishing (a boost counts). Members only.', 'Fishing_Guild'),
  'unlock:hunter-guild-access': info('46 Hunter, not boostable. Members only. You do not need to have done At First Light.', 'Hunter_Guild'),
  "unlock:falconer's-guild": info('43 Hunter at the Piscatoris falconry area. Renting a falcon costs 500 coins from Matthias.', 'Falconry'),
  'unlock:tithe-farm-access': info('34 Farming. Bring a spade, a seed dibber and watering cans (or take them from the Tool Leprechaun).', 'Tithe_Farm'),
  'unlock:volcanic-mine-access': info('50 Mining. Each entry costs 30 numulite, or 3,000 numulite once for permanent access.', 'Volcanic_Mine'),
  'unlock:kourend-library-access': info('The Arceuus Library is in Great Kourend. The wiki lists no entry requirement beyond getting there.', 'Arceuus_Library'),
  'unlock:soul-altar-access': info('90 Runecraft to craft soul runes. No talisman is needed. Reach it by fairy ring CIS, the Arceuus library teleport or the Lovakengj minecart network.', 'Soul_Altar_(Kourend)'),
  'unlock:fire-altar-access': info('A fire talisman (or elemental talisman) to enter the ruins, or a fire tiara (or elemental tiara) worn. 14 Runecraft to craft fire runes.', 'Fire_Altar'),
  'unlock:piscarilius-access': info('Sail with Veos from Port Sarim or Land\'s End, or use the Lovakengj minecart network (20 coins). No favour is needed any more.', 'Port_Piscarilius'),
  'unlock:port-piscarilius-access': info('Sail with Veos from Port Sarim or Land\'s End, or use the Lovakengj minecart network (20 coins). No favour is needed any more.', 'Port_Piscarilius'),
  'unlock:desert-access': info('Nothing to unlock, but bring water south of Shantay Pass or you dehydrate. Pollnivneach and the Agility Pyramid are members only.', 'Kharidian_Desert'),
  'unlock:wilderness-access': info('Nothing needed to enter; the ditch asks you to confirm. The deep Wilderness is members only.', 'Wilderness'),
  'unlock:slayer-master-access': info('Turael: none. Mazchna: 20 combat and Priest in Peril. Vannaka: 40 combat. Chaeldar: 70 combat and Lost City. Konar: 75 combat. Nieve: 85 combat. Duradel: 100 combat, 50 Slayer and Shilo Village.', 'Slayer_master'),
  'unlock:slayer-master-konar': info('Combat level 75.', 'Konar_quo_Maten'),
  'unlock:player-owned-house': info('Buy a house from an estate agent for 1,000 coins, or get one free by finishing the quest Daddy\'s Home.', 'Player-owned_house'),
  'unlock:gilded-altar': info('Built in a chapel room in your house: the chapel room needs 45 Construction (50,000 coins) and the altar 75 Construction (67 with boosts), about 1.2M coins of materials.', 'Gilded_altar'),
  'unlock:player-owned-house-with-a-gilded-altar': info('Built in a chapel room in your house: the chapel room needs 45 Construction (50,000 coins) and the altar 75 Construction (67 with boosts), about 1.2M coins of materials.', 'Gilded_altar'),
  'unlock:superior-garden': info('65 Construction and 75,000 coins: a room in your player-owned house.', 'Superior_garden'),
  'unlock:demon-butler': info('50 Construction. Hired at the Servants\' Guild in East Ardougne; the house needs two bedrooms with beds.', 'Demon_butler'),
  'unlock:enchant-crossbow-bolt-spell': info('4 Magic for the first bolts; later ones need more, up to 87 Magic for onyx. The wiki lists no quest.', 'Enchant_Crossbow_Bolt'),
  'unlock:protect-from-melee': info('43 Prayer.', 'Protect_from_Melee'),
  'unlock:tick-manipulation': info('A technique, not an unlock: you time your clicks against the 0.6 second game tick. No level or quest, but it needs accurate clicking.', 'Tick_manipulation'),
  'unlock:herb-patch-access': info('The usual herb patches need no level or quest. Extra ones come from quests: Trollheim (My Arm\'s Big Adventure), Weiss (Making Friends with My Arm) and Harmony Island (the elite Morytania Diary).', 'Farming'),
  'diary:medium-karamja-diary': info('The Medium Karamja tasks need a mix of levels and quests (Jungle Potion, Shilo Village, The Grand Tree). See the wiki page for the list.', 'Karamja_Diary'),
  'diary:easy-kourend-kebos-diary': info('Easy tasks need levels such as 15 Mining, 25 Thieving and 20 Fishing, and Druidic Ritual for the Herblore task.', 'Kourend_%26_Kebos_Diary'),
  'diary:elite-wilderness-diary': info('The Elite Wilderness tasks need very high levels and several quests. See the wiki page for the list.', 'Wilderness_Diary'),
  'diary:achievement-diary-cape': info('Finish every achievement diary and every quest, then buy it for 99,000 coins from Twiggy O\'Korn in Draynor Village.', 'Achievement_diary_cape'),
}
