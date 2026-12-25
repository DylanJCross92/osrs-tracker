import { describe, it, expect } from 'vitest'
import { DIFFICULTIES, THEMES, nice, presetBoard } from '@/utils/bingoPresets'
import { tileReady, tileTitle } from '@/utils/bingoBoard'

// Boss, clue and minigame names as the hiscores write them (checked against real hiscores data).
const KNOWN = new Set(["Abyssal Sire", "Alchemical Hydra", "Araxxor", "Barrows Chests", "Bryophyta", "Callisto", "Cerberus", "Chambers of Xeric", "Chaos Elemental", "Chaos Fanatic", "Commander Zilyana", "Corporeal Beast", "Crazy Archaeologist", "Dagannoth Prime", "Dagannoth Rex", "Dagannoth Supreme", "Deranged Archaeologist", "Duke Sucellus", "General Graardor", "Giant Mole", "Grotesque Guardians", "Hespori", "K'ril Tsutsaroth", "Kalphite Queen", "King Black Dragon", "Kraken", "Kree'Arra", "Lunar Chests", "Mimic", "Nex", "Nightmare", "Obor", "Phantom Muspah", "Sarachnis", "Scorpia", "Scurrius", "Skotizo", "Tempoross", "The Corrupted Gauntlet", "The Gauntlet", "The Leviathan", "The Whisperer", "Theatre of Blood", "Thermonuclear Smoke Devil", "Tombs of Amascut", "TzKal-Zuk", "TzTok-Jad", "Vardorvis", "Venenatis", "Vet'ion", "Vorkath", "Wintertodt", "Zalcano", "Zulrah", ...['all', 'beginner', 'easy', 'medium', 'hard', 'elite', 'master'].map((t) => `Clue Scrolls (${t})`)])
const COMBAT = new Set(['Attack', 'Strength', 'Defence', 'Ranged', 'Magic', 'Hitpoints', 'Prayer', 'Slayer'])
// A fixed "random" so a failing board can be reproduced.
const seeded = (seed) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
const sizes = [3, 4, 5, 6, 7]

describe('board presets', () => {
  it('fill every size with finished tiles, for every theme and difficulty', () => {
    for (const t of THEMES) for (const d of DIFFICULTIES) for (const size of sizes) {
      const tiles = presetBoard({ theme: t.key, difficulty: d.key, size }, seeded(size * 7 + 1))
      expect(tiles, `${t.key} ${d.key} ${size}`).toHaveLength(size * size)
      expect(tiles.every(tileReady), `${t.key} ${d.key} ${size} not ready`).toBe(true)
    }
  })

  it('only uses bosses, clues and minigames the hiscores have', () => {
    for (const t of THEMES) for (const d of DIFFICULTIES) {
      for (const tile of presetBoard({ theme: t.key, difficulty: d.key, size: 7 }, seeded(3))) {
        if (tile.kind === 'activity') expect(KNOWN.has(tile.name), tile.name).toBe(true)
      }
    }
  })

  it('has no repeats on a normal board', () => {
    for (const t of THEMES.filter((x) => x.key !== 'drops')) {
      const tiles = presetBoard({ theme: t.key, difficulty: 'medium', size: 5 }, seeded(11))
      const keys = tiles.map((x) => `${x.kind}|${x.name}|${x.note}`)
      expect(new Set(keys).size, t.key).toBe(keys.length)
    }
  })

  it('keeps a skiller board free of bosses and combat skills', () => {
    for (const d of DIFFICULTIES) {
      const tiles = presetBoard({ theme: 'skiller', difficulty: d.key, size: 5 }, seeded(5))
      for (const tile of tiles) {
        if (tile.kind === 'activity') expect(['Wintertodt', 'Tempoross', 'Zalcano', 'Hespori']).toContain(tile.name)
        if (tile.kind === 'skill_xp' || tile.kind === 'skill_level') expect(COMBAT.has(tile.name)).toBe(false)
      }
      expect(tiles.filter((x) => x.kind === 'skill_xp').length).toBeGreaterThan(5)
    }
  })

  it('makes a boss board mostly boss kills', () => {
    const tiles = presetBoard({ theme: 'boss', difficulty: 'medium', size: 5 }, seeded(9))
    expect(tiles.filter((x) => x.kind === 'activity').length).toBeGreaterThanOrEqual(12)
  })

  it('makes a drops board of nothing but things to tick by hand', () => {
    const tiles = presetBoard({ theme: 'drops', difficulty: 'hard', size: 4 }, seeded(2))
    expect(tiles.every((x) => x.kind === 'manual')).toBe(true)
  })

  it('asks for more as the difficulty goes up', () => {
    const avgXp = (d) => {
      let sum = 0
      let n = 0
      for (let seed = 1; seed <= 30; seed++) for (const t of presetBoard({ theme: 'skiller', difficulty: d, size: 5 }, seeded(seed))) if (t.kind === 'skill_xp') { sum += t.target; n++ }
      return sum / n
    }
    expect(avgXp('easy')).toBeLessThan(avgXp('medium'))
    expect(avgXp('medium')).toBeLessThan(avgXp('hard'))
    const kills = (d) => presetBoard({ theme: 'raids', difficulty: d, size: 5 }, seeded(4)).filter((x) => x.kind === 'activity').reduce((s, x) => s + x.target, 0)
    expect(kills('easy')).toBeLessThan(kills('hard'))
  })

  it('asks for one TzKal-Zuk kill and no more', () => {
    for (let seed = 1; seed <= 60; seed++) for (const t of presetBoard({ theme: 'raids', difficulty: 'hard', size: 7 }, seeded(seed))) if (t.name === 'TzKal-Zuk') expect(t.target).toBe(1)
  })

  it('reads each tile as words', () => {
    const tiles = presetBoard({ theme: 'mixed', difficulty: 'easy', size: 3 }, seeded(8))
    expect(tiles.every((t) => tileTitle(t).length > 1)).toBe(true)
  })

  it('rounds goals to numbers that look like goals', () => {
    expect(nice(138_000)).toBe(140_000)
    expect(nice(2_100_000)).toBe(2_000_000)
    expect(nice(33_000)).toBe(35_000)
  })
})

describe('what a week can hold', () => {
  it('keeps a skiller board to goals a skiller can have', () => {
    for (let seed = 1; seed <= 40; seed++) for (const tile of presetBoard({ theme: 'skiller', difficulty: 'hard', size: 5 }, seeded(seed))) {
      if (tile.kind === 'manual') expect(tile.note).not.toMatch(/Bandos|boss pet|raid|Dragon claws|Zenyte/)
      if (tile.kind === 'activity') expect(tile.target).toBeLessThanOrEqual(40)
    }
  })

  it('asks for a rare thing once or twice, not dozens', () => {
    for (let seed = 1; seed <= 60; seed++) for (const tile of presetBoard({ theme: 'minigames', difficulty: 'hard', size: 7 }, seeded(seed))) {
      if (tile.name === 'Mimic' || tile.name === 'Hespori') expect(tile.target).toBeLessThanOrEqual(3)
    }
  })
})
