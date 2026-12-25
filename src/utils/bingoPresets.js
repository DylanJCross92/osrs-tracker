import { SKILLS } from '@/utils/bingoBoard'

// Ready-made boards for the bingo setup page: a theme (skiller friendly, boss focused, ...) and a difficulty (easy, medium, hard). They only
// fill the board in; every tile can be changed afterwards. Boss and clue names are written the way the hiscores write them.
export const DIFFICULTIES = [
  { key: 'easy', label: 'Easy', note: 'Small numbers a casual player can reach in a week' },
  { key: 'medium', label: 'Medium', note: 'A real week of playing' },
  { key: 'hard', label: 'Hard', note: 'For players who play a lot' },
]

export const THEMES = [
  { key: 'mixed', label: 'A bit of everything', note: 'Bosses, skills, levels and a few things a leader ticks by hand.' },
  { key: 'skiller', label: 'Skiller friendly', note: 'No fighting needed: skilling XP and levels, skilling minigames and a few goals to tick by hand.' },
  { key: 'boss', label: 'Boss focused', note: 'Kill counts for bosses of every size, with some combat XP and drops to tick by hand.' },
  { key: 'raids', label: 'Raids and endgame', note: 'Raids, the big bosses and the hardest fights.' },
  { key: 'clues', label: 'Clue hunters', note: 'Clue scrolls of every tier, with the skills that help and clue rewards to tick by hand.' },
  { key: 'minigames', label: 'Minigames', note: 'Wintertodt, Tempoross, Barrows and the other minigames and skilling bosses.' },
  { key: 'drops', label: 'Drops and pets', note: 'Every tile is a drop, a pet or an achievement that a leader ticks by hand.' },
]

// Bosses by how hard they are, so a board can hold the right ones. Kill targets for [easy, medium, hard] are beside each tier.
const BOSSES = {
  1: ['Giant Mole', 'King Black Dragon', 'Kalphite Queen', 'Dagannoth Rex', 'Dagannoth Prime', 'Dagannoth Supreme', 'Sarachnis', 'Scurrius', 'Chaos Elemental', 'Deranged Archaeologist', 'Crazy Archaeologist', 'Chaos Fanatic', 'Scorpia', 'Obor', 'Bryophyta', 'Barrows Chests', 'Kraken'],
  2: ['Zulrah', 'Vorkath', 'Cerberus', 'Alchemical Hydra', 'Thermonuclear Smoke Devil', 'Grotesque Guardians', 'Abyssal Sire', 'General Graardor', 'Commander Zilyana', "K'ril Tsutsaroth", "Kree'Arra", 'Corporeal Beast', 'Skotizo', 'Phantom Muspah', 'Callisto', 'Venenatis', "Vet'ion", 'Duke Sucellus', 'Vardorvis', 'The Leviathan', 'The Whisperer', 'The Gauntlet'],
  3: ['Chambers of Xeric', 'Theatre of Blood', 'Tombs of Amascut', 'Nex', 'Nightmare', 'The Corrupted Gauntlet', 'TzTok-Jad', 'TzKal-Zuk', 'Araxxor'],
}
const KILLS = { 1: [10, 25, 60], 2: [5, 15, 35], 3: [1, 3, 8] }
const ONE_ONLY = new Set(['TzKal-Zuk'])
const RAID_NAMES = ['Chambers of Xeric', 'Theatre of Blood', 'Tombs of Amascut', 'Nex', 'Nightmare', 'The Corrupted Gauntlet', 'TzTok-Jad', 'TzKal-Zuk', 'Araxxor', 'Phantom Muspah', 'Duke Sucellus', 'Vardorvis', 'The Leviathan', 'The Whisperer']
// Which tiers each difficulty draws bosses from.
const BOSS_TIERS = { easy: [1, 1, 1, 2], medium: [1, 2, 2, 3], hard: [2, 2, 3, 3] }

const CLUE_TIERS = {
  easy: [['beginner', 10], ['easy', 10], ['medium', 5]],
  medium: [['easy', 15], ['medium', 8], ['hard', 5]],
  hard: [['hard', 12], ['elite', 5], ['master', 3]],
}
const CLUE_ALL = { easy: [15, 25], medium: [30, 50], hard: [60, 100] }

const SKILLER_SKILLS = ['Mining', 'Smithing', 'Fishing', 'Cooking', 'Woodcutting', 'Firemaking', 'Crafting', 'Fletching', 'Herblore', 'Agility', 'Thieving', 'Farming', 'Runecraft', 'Hunter', 'Construction'].filter((s) => SKILLS.includes(s))
const COMBAT_SKILLS = ['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints', 'Prayer', 'Slayer'].filter((s) => SKILLS.includes(s))
const CLUE_SKILLS = ['Thieving', 'Agility', 'Hunter', 'Fishing', 'Crafting', 'Herblore', 'Mining', 'Woodcutting'].filter((s) => SKILLS.includes(s))
const MINIGAME_SKILLS = ['Firemaking', 'Fishing', 'Mining', 'Runecraft', 'Farming', 'Smithing', 'Woodcutting'].filter((s) => SKILLS.includes(s))
const SLOW_SKILLS = new Set(['Farming', 'Construction', 'Runecraft', 'Herblore', 'Hunter'])
const MINIGAMES = ['Wintertodt', 'Tempoross', 'Zalcano', 'Barrows Chests', 'Hespori', 'Mimic', 'Lunar Chests', 'Chaos Fanatic', 'Crazy Archaeologist', 'Deranged Archaeologist']
// How many a week can hold: a Wintertodt game takes minutes, a Mimic needs a rare casket.
const MINIGAME_TARGETS = {
  quick: { easy: [10, 15, 20], medium: [25, 40, 50], hard: [60, 80, 100] },
  slow: { easy: [3, 5, 8], medium: [8, 12, 18], hard: [18, 25, 40] },
  rare: { easy: [1], medium: [1, 2], hard: [2, 3] },
}
const MINIGAME_PACE = { Wintertodt: 'slow', Tempoross: 'slow', Zalcano: 'slow', Hespori: 'rare', Mimic: 'rare' }
const SKILLING_BOSSES = ['Wintertodt', 'Tempoross', 'Zalcano', 'Hespori']

const XP = { easy: [50_000, 100_000, 150_000, 250_000], medium: [250_000, 400_000, 500_000, 750_000], hard: [1_000_000, 1_500_000, 2_000_000, 3_000_000] }
const LEVELS = { easy: [45, 50, 55, 60, 65, 70], medium: [70, 75, 80, 85], hard: [90, 92, 95, 99] }

// Things a leader ticks by hand, by theme and difficulty.
const MANUAL = {
  general: {
    easy: ['Complete a quest', 'Finish an Easy diary', 'Get a clue scroll drop', 'Make 1M gp profit', 'Get a Barrows item', 'Get a Dragon item drop', 'Get a Mole claw', 'Get a Dagannoth ring'],
    medium: ['Finish a Medium diary', 'Complete an Experienced quest', 'Get a Dragon item drop', 'Complete a Hard clue', 'Get a unique from a boss', 'Make 10M gp profit', 'Get a Barrows item', 'Get an Abyssal whip'],
    hard: ['Finish a Hard diary', 'Complete a Master quest', 'Get any boss pet', 'Get a skilling pet', 'Get a Bandos item', 'Complete a Grandmaster quest', 'Get an Elite clue reward', 'Get a unique from a raid'],
  },
  skiller: {
    easy: ['Complete a quest', 'Finish an Easy diary', 'Do a full Farming run', 'Get a skilling outfit piece', 'Complete a Beginner clue', 'Complete an Easy clue', 'Make 1M gp profit'],
    medium: ['Finish a Medium diary', 'Complete an Experienced quest', 'Do a full Farming run', 'Get 3 skilling outfit pieces', 'Complete a Medium clue', 'Complete a Hard clue', 'Make 10M gp profit'],
    hard: ['Finish a Hard diary', 'Complete a Master quest', 'Get a skilling pet', 'Get a full skilling outfit', 'Complete an Elite clue', 'Complete a Grandmaster quest', 'Make 50M gp profit'],
  },
  pvm: {
    easy: ['Get a boss unique', 'Complete a Barrows run', 'Get a Dagannoth ring', 'Get a Mole claw', 'Kill a boss for the first time'],
    medium: ['Get a unique from a boss', 'Get an Abyssal whip', 'Get a Bandos item', 'Get any boss pet', 'Finish a Combat Achievements tier'],
    hard: ['Get any boss pet', 'Get a unique from a raid', 'Get a Dragon claws', 'Finish a Hard Combat Achievements tier', 'Get a Bandos item'],
  },
  clues: {
    easy: ['Get a clue scroll reward', 'Complete a Beginner clue', 'Complete an Easy clue', 'Get a clue scroll from a monster drop'],
    medium: ['Complete a Medium clue', 'Complete a Hard clue', 'Get a clue scroll from a boss', 'Get a Gilded item'],
    hard: ['Complete an Elite clue', 'Complete a Master clue', 'Get a Third age item', 'Get a clue pet (Bloodhound)'],
  },
  minigames: {
    easy: ['Complete a Barrows run', 'Light 100 logs', 'Get a Wintertodt supply crate', 'Get a Fish barrel'],
    medium: ['Get a Tome of fire', 'Get a Tome of water', 'Get a Barrows item', 'Get a Zalcano shard'],
    hard: ['Get a Wintertodt pet (Phoenix)', 'Get a Tempoross pet (Tiny tempor)', 'Get a Zalcano pet (Smolcano)', 'Get a Dragon harpoon'],
  },
  drops: {
    easy: ['Get a Barrows item', 'Get a Dragon item drop', 'Get a clue scroll drop', 'Get a Mole claw', 'Get a Dagannoth ring', 'Get an Abyssal whip', 'Get a Granite maul', 'Get a Rune item drop', 'Get a Brimstone key', 'Get a Dragon boots'],
    medium: ['Get a unique from a boss', 'Get a Dragon item drop', 'Get a Bandos item', 'Get an Armadyl item', 'Get a Saradomin item', 'Get a Zamorak item', 'Get a Trident of the seas', 'Get a Kraken tentacle', 'Get a Dragon chainbody', 'Get a Pegasian crystal', 'Get a Smouldering stone', 'Get a Draconic visage'],
    hard: ['Get any boss pet', 'Get a skilling pet', 'Get a unique from a raid', 'Get a Dragon claws', 'Get a Zenyte shard', 'Get a Tanzanite fang', 'Get a Magic fang', 'Get a Serpentine visage', 'Get a Dragon pickaxe', 'Get a Bandos hilt', 'Get an Armadyl hilt', 'Get a Master clue reward'],
  },
}

/** A round number for a goal: 138,000 becomes 140,000. */
export function nice(n) {
  const step = n >= 1_000_000 ? 250_000 : n >= 250_000 ? 50_000 : n >= 50_000 ? 10_000 : 5_000
  return Math.max(step, Math.round(n / step) * step)
}

/**
 * A board to start from. `size` is the side of the board; the tiles come back in board order, size * size of them. `rand` is Math.random unless a
 * test passes its own. No two tiles are the same: a boss or skill appears once, and only when a theme has run out does one come back with another
 * target.
 */
export function presetBoard({ theme = 'mixed', difficulty = 'medium', size = 5 }, rand = Math.random) {
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const total = size * size
  const diff = DIFFICULTIES.some((d) => d.key === difficulty) ? difficulty : 'medium'
  const tiles = []
  const used = new Set()
  const manualUsed = new Set()
  let strict = 1 // 1: one of a kind of boss or skill; 2: same boss with another target; 3: anything

  const keyOf = (t) => (strict === 1 ? `${t.kind}|${t.name}|${t.note}` : strict === 2 ? `${t.kind}|${t.name}|${t.target}|${t.note}` : `${tiles.length}`)
  const add = (t) => {
    const k = keyOf(t)
    if (used.has(k)) return false
    used.add(k)
    tiles.push({ kind: t.kind, name: t.name || '', target: t.target ?? '', note: t.note || '' })
    return true
  }

  const bossTile = (names, tierOf) => {
    const name = pick(names)
    const tier = tierOf ? tierOf(name) : pick(BOSS_TIERS[diff])
    const ladder = KILLS[tier]
    const target = ONE_ONLY.has(name) ? 1 : ladder[['easy', 'medium', 'hard'].indexOf(diff)]
    return { kind: 'activity', name, target }
  }
  const tierOfName = (name) => (BOSSES[1].includes(name) ? 1 : BOSSES[2].includes(name) ? 2 : 3)
  const bossesFor = () => {
    const tiers = new Set(BOSS_TIERS[diff])
    return [...tiers].flatMap((t) => BOSSES[t])
  }
  const skillXpTile = (skills) => {
    const name = pick(skills)
    const base = pick(XP[diff])
    return { kind: 'skill_xp', name, target: nice(SLOW_SKILLS.has(name) ? base * 0.5 : base) }
  }
  const levelTile = (skills) => ({ kind: 'skill_level', name: pick(skills), target: pick(LEVELS[diff]) })
  const clueTile = () => {
    if (rand() < 0.25) return { kind: 'activity', name: 'Clue Scrolls (all)', target: pick(CLUE_ALL[diff]) }
    const [tier, target] = pick(CLUE_TIERS[diff])
    return { kind: 'activity', name: `Clue Scrolls (${tier})`, target }
  }
  const minigameTile = (names) => {
    const name = pick(names)
    return { kind: 'activity', name, target: pick(MINIGAME_TARGETS[MINIGAME_PACE[name] || 'quick'][diff]) }
  }
  const manualTile = (groups) => {
    const pool = groups.flatMap((g) => MANUAL[g][diff]).filter((n) => !manualUsed.has(n))
    if (!pool.length) return null
    const note = pick(pool)
    manualUsed.add(note)
    return { kind: 'manual', note }
  }

  // What each theme draws, as [weight, make] pairs. A make that returns nothing falls back to the next one.
  const recipes = {
    mixed: [
      [35, () => bossTile(bossesFor(), tierOfName)],
      [8, clueTile],
      [24, () => skillXpTile(SKILLS)],
      [10, () => levelTile(SKILLS)],
      [23, () => manualTile(['general'])],
    ],
    skiller: [
      [50, () => skillXpTile(SKILLER_SKILLS)],
      [14, () => levelTile(SKILLER_SKILLS)],
      [14, () => minigameTile(SKILLING_BOSSES)],
      [22, () => manualTile(['skiller'])],
    ],
    boss: [
      [66, () => bossTile(bossesFor(), tierOfName)],
      [10, () => skillXpTile(COMBAT_SKILLS)],
      [4, () => levelTile(COMBAT_SKILLS)],
      [20, () => manualTile(['pvm'])],
    ],
    raids: [
      [62, () => bossTile(RAID_NAMES, (n) => (BOSSES[3].includes(n) ? 3 : 2))],
      [12, () => bossTile(BOSSES[2], () => 2)],
      [10, () => skillXpTile(COMBAT_SKILLS)],
      [16, () => manualTile(['pvm'])],
    ],
    clues: [
      [42, clueTile],
      [24, () => skillXpTile(CLUE_SKILLS)],
      [10, () => levelTile(CLUE_SKILLS)],
      [24, () => manualTile(['clues', 'general'])],
    ],
    minigames: [
      [46, () => minigameTile(MINIGAMES)],
      [24, () => skillXpTile(MINIGAME_SKILLS)],
      [12, () => levelTile(MINIGAME_SKILLS)],
      [18, () => manualTile(['minigames', 'general'])],
    ],
    drops: [[100, () => manualTile(['drops'])]],
  }
  const recipe = recipes[theme] || recipes.mixed
  const weightTotal = recipe.reduce((sum, [w]) => sum + w, 0)
  const roll = () => {
    let r = rand() * weightTotal
    for (const [w, make] of recipe) if ((r -= w) < 0) return make
    return recipe[recipe.length - 1][1]
  }

  let guard = 0
  while (tiles.length < total && guard++ < 4000) {
    if (guard === 600) strict = 2
    if (guard === 1500) strict = 3
    const t = roll()()
    if (t) add(t)
  }
  // Every other way ran out: plain goals to tick by hand.
  while (tiles.length < total) tiles.push({ kind: 'manual', name: '', target: '', note: `Goal ${tiles.length + 1}` })
  return tiles
}
