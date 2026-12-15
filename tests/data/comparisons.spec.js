import { describe, expect, it } from 'vitest'
import { COMPARISON_DEFS, allComparisons, buildComparison, buildPlayerComparison, comparisonDef, comparisonPath, comparisonsForMethod, hoursForSide } from '@/data/comparisons'
import { getMethod } from '@/data/trainingMethods'
import { allMethodPages } from '@/data/methodPages'
import { xpAtLevel } from '@/utils/xpLevels'
import router from '@/router'

describe('method comparison pages', () => {
  const pages = allComparisons()

  it('has the planned set of pairs, none of them thin', () => {
    expect(COMPARISON_DEFS.length).toBeGreaterThanOrEqual(15)
    for (const p of pages) expect(p.time.length, `${p.slug} time rows`).toBeGreaterThan(2)
  })

  it('builds a page for every pair, with its own address, title and description', () => {
    expect(pages).toHaveLength(COMPARISON_DEFS.length)
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length)
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    for (const p of pages) {
      expect(p.path).toBe(comparisonPath(p.slug))
      expect(p.title.endsWith('| TickGains')).toBe(true)
      expect(p.description.length).toBeGreaterThan(60)
      expect(p.description.length).toBeLessThanOrEqual(160)
      expect(p.faq.length).toBeGreaterThanOrEqual(4)
      expect(p.bands.length).toBeGreaterThan(1)
      expect(p.verdict.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('only ships a pair with real methods, a level range both cover, and a hand-written note of its own', () => {
    const notes = new Set()
    for (const def of COMPARISON_DEFS) {
      for (const id of [...def.a.ids, ...def.b.ids]) expect(getMethod(id), `${def.slug}: ${id}`).toBeTruthy()
      expect(def.slug).toMatch(/^[a-z0-9-]+-vs-[a-z0-9-]+$/)
      expect(def.note.length, `${def.slug} note`).toBeGreaterThan(150)
      notes.add(def.note)
      const page = buildComparison(def)
      expect(page, `${def.slug} has no level both sides cover`).not.toBeNull()
      expect(page.to).toBeGreaterThan(page.from)
    }
    expect(notes.size).toBe(COMPARISON_DEFS.length)
  })

  it('says which side is ahead from the rates, level by level', () => {
    const p = pages.find((x) => x.slug === 'motherlode-mine-vs-crashed-stars')
    // Crashed stars is quicker at 30 to 40 and Motherlode from 41: the verdict has to say the lead changes.
    expect(p.verdict[0]).toContain('changes with level')
    const at = (level) => p.bands.find((b) => b.level === level)
    expect(at(30).xp).toBe('b')
    expect(at(60).xp).toBe('a')
    expect(p.time.at(-1)).toMatchObject({ from: 30, to: 99, faster: 'a' })
    const gilded = pages.find((x) => x.slug === 'chaos-altar-vs-gilded-altar')
    expect(gilded.bands.every((b) => b.xp === 'b' && b.gp === 'a')).toBe(true)
  })

  it('compares a group of methods by its best member at each level', () => {
    const p = pages.find((x) => x.slug === 'chaos-altar-vs-gilded-altar')
    expect(p.bands.find((b) => b.level === 60).b.name).toMatch(/^Dragon bones at a Gilded Altar/)
    expect(p.bands.find((b) => b.level === 80).b.name).toMatch(/^Superior dragon bones/)
  })

  it('says so when one side has no gp figure instead of inventing a winner', () => {
    const p = pages.find((x) => x.slug === 'blessed-bone-shards-vs-dragon-bones')
    expect(p.verdict.join(' ')).toContain('no gp figure for Blessed bone shards')
    expect(p.bands.every((b) => b.gp === null)).toBe(true)
  })

  it('adds up hours level by level and returns null where a side cannot do the stretch', () => {
    const motherlode = [getMethod('mining-motherlode')]
    expect(hoursForSide(motherlode, 30, 40)).toBeGreaterThan(0)
    expect(hoursForSide(motherlode, 10, 20)).toBeNull()
    expect(hoursForSide(motherlode, 50, 50)).toBe(0)
    expect(xpAtLevel(40)).toBeGreaterThan(xpAtLevel(30))
  })

  it('works out a player\'s own comparison from their level, XP and what they can use', () => {
    const def = comparisonDef('chaos-altar-vs-gilded-altar')
    const mine = buildPlayerComparison(def, { levels: { Prayer: 52 }, xp: { Prayer: xpAtLevel(52) } })
    expect(mine.level).toBe(52)
    expect(mine.better).toBe('b')
    expect(mine.b.hours).toBeLessThan(mine.a.hours)
    // Below the Chaos Altar's level 43, only the Gilded Altar can be used yet.
    const low = buildPlayerComparison(def, { levels: { Prayer: 20 }, xp: { Prayer: xpAtLevel(20) } })
    expect(low.a.now).toBeNull()
    expect(low.a.opensAt).toBe(43)
    expect(buildPlayerComparison(def, { levels: {} })).toBeNull()
    // A maxed player has nothing left to train.
    expect(buildPlayerComparison(def, { levels: { Prayer: 99 }, xp: { Prayer: xpAtLevel(99) } }).a.hours).toBe(0)
  })

  it('links each method page to the comparisons it is in, and the route resolves', () => {
    expect(comparisonsForMethod('prayer-dragon').map((c) => c.slug).sort()).toEqual(['blessed-bone-shards-vs-dragon-bones', 'chaos-altar-vs-gilded-altar'])
    expect(comparisonsForMethod('agility-gnome')).toEqual([])
    const page = allMethodPages().find((p) => p.id === 'mining-motherlode')
    expect(page.compare.map((c) => c.path)).toEqual(['/vs/motherlode-mine-vs-crashed-stars'])
    expect(router.resolve('/vs/motherlode-mine-vs-crashed-stars').name).toBe('comparison')
    expect(router.resolve('/vs').name).toBe('comparison')
    expect(comparisonDef('nope')).toBeNull()
  })
})
