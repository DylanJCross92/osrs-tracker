import { describe, expect, it } from 'vitest'
import { parseCommand } from '@/utils/searchCommands'
import { combatLevel } from '@/utils/combat'
import { ITEM_GOALS } from '@/data/itemGoals'
import { QUEST_LIST } from '@/data/questList'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { getQuest } from '@/data/quests'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const skills = (o) => o
const goalOf = (c, skill) => c.goals.find((g) => g.skill === skill)

describe('lines that are not commands', () => {
  it('leaves ordinary searches and bare names alone', () => {
    for (const t of ['', 'dragon slayer 2', 'fire cape', 'twisted bow', 'abyssal', 'afk training', 'mining', 'hello there', 'in 2 weeks', '4 h']) expect(parseCommand(t), t).toBeNull()
  })
})

describe('names are never taken for commands', () => {
  it('leaves the name of every quest, item and skill to the ordinary search', () => {
    for (const name of [...QUEST_LIST.filter((q) => getQuest(q.slug)).map((q) => q.name), ...ITEM_GOALS.map((i) => i.name), ...SKILL_NAMES]) expect(parseCommand(name), name).toBeNull()
  })

  it('never reads a method name on its own as a plan with a problem to explain', () => {
    for (const m of TRAINING_METHODS) {
      const c = parseCommand(m.name)
      expect(c?.problem ?? '', m.name).toBe('')
    }
  })
})

describe('several goals in one line', () => {
  it('mixes skills, a quest and an item', () => {
    const c = parseCommand('99 mining, 80 slayer, dragon slayer 2, fire cape')
    expect(c.goals.map((g) => [g.skill, g.level])).toEqual([['Mining', 99], ['Slayer', 80]])
    expect(c.quests).toEqual(['dragon-slayer-ii'])
    expect(c.items).toEqual(['fire-cape'])
    expect(c.phrases).toEqual(['Mining to 99', 'Slayer to 80', 'Quest: Dragon Slayer II', 'Item: Fire cape'])
  })

  it('reads "and" between parts and keeps names that contain it', () => {
    expect(parseCommand('99 mining and fire cape').items).toEqual(['fire-cape'])
    expect(parseCommand("rag and bone man ii, 70 attack").quests).toHaveLength(1)
  })

  it('takes a quest cape and the higher of the same skill twice', () => {
    const c = parseCommand('quest cape, 70 attack, 80 attack')
    expect(c.quests).toEqual(['quest-cape'])
    expect(goalOf(c, 'Attack').level).toBe(80)
  })

  it('does not guess when one part is not understood', () => {
    expect(parseCommand('99 mining, flibbertigibbet')).toBeNull()
  })
})

describe('a way to train', () => {
  it('sets the method for a skill goal', () => {
    const c = parseCommand('99 woodcutting teaks, 70 mining')
    expect(goalOf(c, 'Woodcutting')).toMatchObject({ level: 99, method: 'woodcutting-teak', via: 'Teak trees' })
    expect(goalOf(c, 'Mining').method).toBeUndefined()
  })

  it('works without an amount and with the method alone', () => {
    const a = parseCommand('mining via motherlode')
    expect(a.goals).toHaveLength(1)
    expect(a.goals[0]).toMatchObject({ skill: 'Mining', method: expect.stringContaining('motherlode') })
    expect(a.goals[0].level).toBeUndefined()
    expect(parseCommand('motherlode mine, 70 attack').goals.map((g) => g.skill)).toEqual(['Mining', 'Attack'])
  })

  it('reads afk and low effort as the ways that need little attention', () => {
    for (const line of ['99 rcing afk', '99 runecrafting low effort', '99 rc afk']) {
      const c = parseCommand(line)
      expect(c, line).not.toBeNull()
      const picked = c.choices ? c.choices : [{ id: c.goals[0].method }]
      expect(picked.length, line).toBeGreaterThan(0)
      if (c.choices) {
        expect(c.problem).toMatch(/AFK or low effort Runecraft/)
        for (const x of c.choices) expect(x.skill).toBe('Runecraft')
        expect(parseCommand(c.choices[0].say).goals[0]).toMatchObject({ skill: 'Runecraft', level: 99 })
      } else expect(c.goals[0]).toMatchObject({ skill: 'Runecraft', level: 99 })
    }
    // Several words still narrow it, and a skill is still needed.
    expect(parseCommand('afk')).toBeNull()
  })

  it('says so when more than one way fits', () => {
    const c = parseCommand('99 agility rooftop')
    expect(c.problem).toMatch(/More than one Agility method fits/)
    expect(c.choices.length).toBeGreaterThan(1)
  })

  it('lists every method that fits so the player can pick, and picking one reads as that method', () => {
    const c = parseCommand('99 mage bolts')
    expect(c.problem).toMatch(/More than one Magic method fits/)
    expect(c.choices.map((x) => x.name)).toEqual(expect.arrayContaining(['Enchant opal bolts', 'Enchant ruby bolts', 'Enchant ruby dragon bolts']))
    const picked = parseCommand(c.choices.find((x) => x.name === 'Enchant ruby dragon bolts').say)
    expect(picked.goals[0]).toMatchObject({ skill: 'Magic', level: 99, method: 'magic-enchant-ruby-dragon-bolts' })
    expect(parseCommand(c.choices.find((x) => x.name === 'Enchant ruby bolts').say).goals[0].method).toBe('magic-enchant-ruby-bolts')
    for (const x of c.choices) expect(parseCommand(x.say).goals[0].via, x.say).toBe(x.name)
  })

  it('finds a method by what it needs or does, not only by its name', () => {
    const c = parseCommand('99 mage crossbow')
    expect(c.choices.map((x) => x.name)).toContain('Enchant ruby bolts')
  })
})

describe('money', () => {
  it('reads an amount to make', () => {
    for (const t of ['make 50m', 'earn 50m gp', 'I want to make 50 million gp while training', '50m gp', 'money plan 50m', 'make 1.5b']) expect(parseCommand(t)?.money, t).toBeGreaterThan(0)
    expect(parseCommand('make 50m').money).toBe(50_000_000)
    expect(parseCommand('make 1.5b').money).toBe(1_500_000_000)
    expect(parseCommand('make 50m').phrases).toEqual(['Earn 50M gp while training'])
  })

  it('does not take other numbers for money', () => {
    expect(parseCommand('make 50')).toBeNull()
    expect(parseCommand('get 99 mining').money).toBeNull()
    expect(parseCommand('make 500k').problem).toMatch(/1M/)
  })

  it('finds the item to afford', () => {
    expect(parseCommand('afford twisted bow').afford).toBe('twisted-bow')
    expect(parseCommand('save up for a fire cape').afford).toBe('fire-cape')
    expect(parseCommand('afford hello')).toBeNull()
  })
})

describe('time', () => {
  it('reads hours a day', () => {
    for (const t of ['99 mining at 4 hours a day', '99 mining 4h/day', '99 mining, 4 hrs per day', '99 mining 4h daily']) expect(parseCommand(t)?.hours, t).toBe(4)
    expect(parseCommand('set hours to 6').hours).toBe(6)
    expect(parseCommand('I play 3.5 hours a day').hours).toBe(3.5)
    expect(parseCommand('40 hours a day').problem).toMatch(/0.5 to 24/)
  })

  it('reads a time limit', () => {
    expect(parseCommand('99 fishing in 2 weeks').deadline).toEqual({ days: 14 })
    expect(parseCommand('99 fishing within a month').deadline).toEqual({ days: 30 })
    expect(parseCommand('70 slayer in 10 hours').deadline).toEqual({ playHours: 10 })
    expect(parseCommand('99 fishing in 3 days at 6h a day')).toMatchObject({ deadline: { days: 3 }, hours: 6 })
    expect(parseCommand('99 fishing in 2 weeks').phrases).toEqual(['Fishing to 99', 'within 2 weeks'])
  })

  it('asks what fits in some time', () => {
    expect(parseCommand('what can I do in 10 hours').budget).toEqual({ playHours: 10 })
    expect(parseCommand('anything in 2 days').budget).toEqual({ days: 2 })
    expect(parseCommand('goals under 5 hours').budget).toEqual({ playHours: 5 })
  })
})

describe('whole-account goals', () => {
  it('reads a total level and cheapest first', () => {
    const levels = Object.fromEntries(['Attack', 'Strength', 'Defence', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction', 'Sailing'].map((s) => [s, 60]).concat([['Hitpoints', 70]]))
    const c = parseCommand('total level 1500', { levels })
    expect(c.derived[0]).toMatchObject({ kind: 'total', target: 1500, from: 1450, reached: false })
    const gain = c.goals.reduce((t, g) => t + g.level - levels[g.skill], 0)
    expect(1450 + gain).toBe(1500)
    expect(parseCommand('1500 total', { levels }).derived[0].target).toBe(1500)
  })

  it('says when a total level is already reached or cannot be', () => {
    expect(parseCommand('total level 500', { levels: { Attack: 99, Strength: 99, Defence: 99, Hitpoints: 99, Ranged: 99, Magic: 99 } }).derived[0].reached).toBe(true)
    expect(parseCommand('total level 3000').problem).toMatch(/highest total level/)
  })

  it('reads a combat level and gets there', () => {
    const levels = { Attack: 40, Strength: 40, Defence: 40, Hitpoints: 40, Ranged: 1, Prayer: 20, Magic: 1 }
    const c = parseCommand('combat 100', { levels })
    const after = { ...levels, ...Object.fromEntries(c.goals.map((g) => [g.skill, g.level])) }
    expect(combatLevel(after)).toBeGreaterThanOrEqual(100)
    expect(combatLevel({ ...after, ...Object.fromEntries(c.goals.map((g) => [g.skill, g.level - 1])) })).toBeLessThan(100 + 3)
    expect(parseCommand('combat 130').problem).toMatch(/126/)
    expect(parseCommand('combat 10', { levels }).derived[0].reached).toBe(true)
  })

  it('leaves out skills a build never trains', () => {
    const c = parseCommand('combat 60', { locked: new Set(['Attack', 'Strength']) })
    expect(c.goals.some((g) => ['Attack', 'Strength'].includes(g.skill))).toBe(false)
  })
})

describe('settings', () => {
  it('reads the kind of account', () => {
    expect(parseCommand('ironman').account).toEqual({ iron: true, ironKind: 'standard' })
    expect(parseCommand('hardcore ironman').account).toEqual({ iron: true, ironKind: 'hardcore' })
    expect(parseCommand('hcim').account).toEqual({ iron: true, ironKind: 'hardcore' })
    expect(parseCommand('f2p').account).toEqual({ members: false })
    expect(parseCommand('free to play').account).toEqual({ members: false })
    expect(parseCommand('members').account).toEqual({ members: true })
    expect(parseCommand('main account').account).toEqual({ iron: false })
    expect(parseCommand('1 defence pure').account).toEqual({ build: 'pure' })
    expect(parseCommand('skiller').account).toEqual({ build: 'skiller' })
  })

  it('goes with goals', () => {
    const c = parseCommand('base 70 ironman, 4 hours a day')
    expect(c).toMatchObject({ base: 70, hours: 4, account: { iron: true, ironKind: 'standard' } })
    expect(c.phrases).toEqual(['Every skill to 70', 'Ironman', '4 h a day'])
    expect(parseCommand('99 mining f2p').account).toEqual({ members: false })
  })
})
