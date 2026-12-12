import { describe, expect, it } from 'vitest'
import { buildQuestPath } from '@/utils/questPath'
import { questSlug } from '@/utils/questSlug'

describe('buildQuestPath', () => {
  it('orders the quests first before the one wanted, each once, ending with it', () => {
    const p = buildQuestPath('monkey-madness-ii')
    const names = p.steps.map((s) => s.name)
    expect(names.at(-1)).toBe('Monkey Madness II')
    expect(new Set(names).size).toBe(names.length)
    expect(names.indexOf('Monkey Madness I')).toBeLessThan(names.indexOf('Monkey Madness II'))
    expect(names.indexOf('Tree Gnome Village')).toBeLessThan(names.indexOf('Monkey Madness I'))
    expect(p.questsTotal).toBe(names.length)
    expect(p.next.slug).toBe(questSlug(names[0]))
  })

  it('counts finished quests and moves "next" past them', () => {
    const first = buildQuestPath('monkey-madness-ii').steps[0].slug
    const p = buildQuestPath('monkey-madness-ii', { done: new Set([first]) })
    expect(p.questsDone).toBe(1)
    expect(p.next.slug).not.toBe(first)
    expect(p.complete).toBe(false)
    const all = buildQuestPath('monkey-madness-ii', { done: new Set(p.steps.map((s) => s.slug)) })
    expect(all.complete).toBe(true)
    expect(all.next).toBe(null)
    expect(all.levelsMet).toBe(all.levelsTotal)
  })

  it('lists a level once, on the first quest that needs it, and again only when a later quest needs more', () => {
    const p = buildQuestPath('monkey-madness-ii')
    const seen = {}
    for (const s of p.steps) for (const n of s.needs) {
      expect(n.level).toBeGreaterThan(seen[n.skill] || 0)
      seen[n.skill] = n.level
    }
  })

  it('checks levels off from the player, and from ticks when there is no player', () => {
    const base = buildQuestPath('monkey-madness-ii')
    const need = base.steps.flatMap((s) => s.needs)[0]
    expect(need.met).toBe(false)
    const withLevels = buildQuestPath('monkey-madness-ii', { levels: { [need.skill]: need.level } })
    expect(withLevels.levelsMet).toBeGreaterThan(0)
    const ticked = buildQuestPath('monkey-madness-ii', { ticked: new Set([`${need.skill}:${need.level}`]) })
    expect(ticked.steps.flatMap((s) => s.needs)[0].met).toBe(true)
  })

  it('knows a step is ready only when everything before it is done and its levels are met', () => {
    const p = buildQuestPath('monkey-madness-ii', { levels: Object.fromEntries(['Attack', 'Strength', 'Defence', 'Magic', 'Ranged', 'Prayer', 'Slayer', 'Crafting', 'Hunter', 'Thieving', 'Firemaking', 'Agility', 'Farming', 'Woodcutting', 'Mining', 'Smithing', 'Herblore', 'Cooking', 'Fishing', 'Fletching', 'Runecraft', 'Construction', 'Hitpoints', 'Sailing'].map((s) => [s, 99])) })
    expect(p.steps.filter((s) => s.ready).length).toBe(1)
    expect(p.steps[0].ready).toBe(true)
  })

  it('returns null for an unknown quest', () => {
    expect(buildQuestPath('not-a-quest')).toBe(null)
  })
})

describe('pathSuggestion', () => {
  it('turns the next step into a card that says where it is on the route and what to train first', async () => {
    const { pathSuggestion } = await import('@/utils/questPath')
    const path = buildQuestPath('monkey-madness-ii')
    const s = pathSuggestion(path)
    expect(s).toMatchObject({ kind: 'quest', onPath: true, name: path.steps[0].name, id: `quest:${path.steps[0].slug}`, status: 'almost' })
    expect(s.why).toContain('Step 1 of 12')
    expect(s.why).toContain('Monkey Madness II')
    expect(s.note).toMatch(/^Train first: \d+ /)
  })
  it('says the levels are met, and names the quest itself at the end, and is null when done or without a route', async () => {
    const { pathSuggestion } = await import('@/utils/questPath')
    const all = buildQuestPath('monkey-madness-ii')
    const doneButLast = new Set(all.steps.slice(0, -1).map((s) => s.slug))
    const levels = Object.fromEntries(all.steps.flatMap((s) => s.needs).map((n) => [n.skill, 99]))
    const last = pathSuggestion(buildQuestPath('monkey-madness-ii', { done: doneButLast, levels }))
    expect(last.status).toBe('ready')
    expect(last.note).toBe('You meet every level it needs')
    expect(last.why).toContain('leads to')
    expect(pathSuggestion(buildQuestPath('monkey-madness-ii', { done: new Set(all.steps.map((s) => s.slug)) }))).toBe(null)
    expect(pathSuggestion(null)).toBe(null)
  })
})

describe('route times', () => {
  it('gives each quest a fastest and an average time, the fastest being the quicker half', async () => {
    const { questTime } = await import('@/utils/questPath')
    expect(questTime(40)).toEqual({ fast: 20, avg: 40 })
    expect(questTime(15)).toEqual({ fast: 10, avg: 15 })
    expect(questTime(300)).toEqual({ fast: 150, avg: 300 })
    expect(questTime(undefined)).toEqual({ fast: 0, avg: 0 })
    const p = buildQuestPath('monkey-madness-ii')
    for (const s of p.steps) expect(s.time.fast).toBeLessThanOrEqual(s.time.avg)
  })

  it('adds up the time left and the whole route, and the time left shrinks as quests are done', () => {
    const p = buildQuestPath('monkey-madness-ii')
    expect(p.timeTotal.avg).toBe(p.steps.reduce((n, s) => n + s.time.avg, 0))
    expect(p.timeLeft).toEqual(p.timeTotal)
    const first = p.steps[0]
    const after = buildQuestPath('monkey-madness-ii', { done: new Set([first.slug]) })
    expect(after.timeLeft.avg).toBe(p.timeTotal.avg - first.time.avg)
    expect(after.timeTotal).toEqual(p.timeTotal)
  })

  it('writes a range in the plainest way', async () => {
    const { formatTimeRange } = await import('@/utils/questPath')
    expect(formatTimeRange({ fast: 20, avg: 40 })).toBe('20–40 min')
    expect(formatTimeRange({ fast: 45, avg: 90 })).toBe('45 min – 1 h 30 min')
    expect(formatTimeRange({ fast: 120, avg: 240 })).toBe('2–4 h')
    expect(formatTimeRange({ fast: 150, avg: 300 })).toBe('2 h 30 min – 5 h')
    expect(formatTimeRange({ fast: 0, avg: 0 })).toBe('')
  })
})

describe('rounded totals', () => {
  it('rounds a long total to the nearest quarter of an hour, and leaves short ones alone', async () => {
    const { formatTimeRange } = await import('@/utils/questPath')
    expect(formatTimeRange({ fast: 605, avg: 1205 }, { round: true })).toBe('10–20 h')
    expect(formatTimeRange({ fast: 20, avg: 40 }, { round: true })).toBe('20–40 min')
  })

  it('the quest cape route is every full quest, easiest first, each once, with no step for the cape itself', () => {
    const p = buildQuestPath('quest-cape')
    const names = p.steps.map((s) => s.name)
    expect(p.name).toBe('Quest cape')
    expect(p.target).toBe('quest-cape')
    expect(names).not.toContain('Quest cape')
    expect(new Set(names).size).toBe(names.length)
    expect(names.length).toBeGreaterThanOrEqual(190)
    expect(names.indexOf('Cook\'s Assistant')).toBeLessThan(names.indexOf('Dragon Slayer II'))
    // A quest never comes before one it needs.
    expect(names.indexOf('Desert Treasure I')).toBeLessThan(names.indexOf('Desert Treasure II - The Fallen Empire'))
    expect(p.complete).toBe(false)
    const all = buildQuestPath('quest-cape', { done: new Set(p.steps.map((s) => s.slug)) })
    expect(all.complete).toBe(true)
  })
})

describe('the levels a route still asks for', () => {
  it('lists each skill once at its highest unmet level, and drops what is met or done', async () => {
    const { buildQuestPath, outstandingLevels } = await import('@/utils/questPath')
    const path = buildQuestPath('monkey-madness-ii', { done: new Set(), levels: { Slayer: 69, Crafting: 10 } })
    const out = outstandingLevels(path)
    expect(new Set(out.map((n) => n.skill)).size).toBe(out.length)
    expect(out.find((n) => n.skill === 'Slayer')).toBeUndefined()
    const crafting = out.find((n) => n.skill === 'Crafting')
    expect(crafting.have).toBe(10)
    expect(crafting.level).toBeGreaterThan(10)
    expect(outstandingLevels(null)).toEqual([])
  })
})
