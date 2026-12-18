import { describe, expect, it } from 'vitest'
import { afkGuideFor, allTrainingLists, AFK_TOPICS } from '@/data/trainingLists'
import { allMethodPages } from '@/data/methodPages'
import router from '@/router'

describe('AFK and money making lists', () => {
  const lists = allTrainingLists()
  const byPath = Object.fromEntries(lists.map((l) => [l.path, l]))
  const methodPaths = new Set(allMethodPages().map((p) => p.path))

  it('has a hub, a page for each topic and the money page, each with its own title and description', () => {
    expect(lists.map((l) => l.path)).toEqual(['/afk', ...AFK_TOPICS.map((t) => `/afk/${t.slug}`), '/money-making'])
    expect(new Set(lists.map((l) => l.title)).size).toBe(lists.length)
    for (const l of lists) {
      expect(l.title.length, l.title).toBeLessThanOrEqual(62)
      expect(l.description.length, l.description).toBeLessThanOrEqual(170)
      expect(router.resolve(l.path).name).not.toBe('notFound')
    }
  })

  it('only links to method pages that exist, with more than one method on every page', () => {
    for (const l of lists) {
      expect(l.rows.length, l.path).toBeGreaterThan(1)
      for (const r of [...l.rows, ...l.low]) expect(methodPaths.has(r.path), r.path).toBe(true)
    }
  })

  it('lists only AFK methods on the AFK pages, and each melee method once', () => {
    for (const l of lists.filter((x) => x.kind !== 'money')) expect(l.rows.every((r) => r.intensity === 'AFK'), l.path).toBe(true)
    const names = byPath['/afk/melee'].rows.map((r) => r.name)
    expect(new Set(names).size).toBe(names.length)
    expect(byPath['/afk'].rows.some((r) => r.skill === 'Hitpoints')).toBe(false)
  })

  it('counts the long one-click methods as AFK', () => {
    const names = byPath['/afk'].rows.map((r) => r.name)
    for (const n of ['Cannonballs', 'Karambwans (Hosidius, AFK)', 'Monkfish (small net)', 'Blisterwood tree']) expect(names).toContain(n)
  })

  it('ranks only methods that pay, highest first', () => {
    const gp = byPath['/money-making'].rows.map((r) => r.gp)
    expect(gp.every((v) => v > 0)).toBe(true)
    expect([...gp].sort((a, b) => b - a)).toEqual(gp)
  })

  it('answers every question with words, not blanks', () => {
    for (const l of lists) for (const f of l.faq) expect(f.a, `${l.path}: ${f.q}`).not.toMatch(/undefined|NaN|^\.|: \.|are \.|, \./)
  })

  it('points each skill at the AFK page that covers it', () => {
    expect(afkGuideFor('Strength').path).toBe('/afk/melee')
    expect(afkGuideFor('Hitpoints').path).toBe('/afk/melee')
    expect(afkGuideFor('Fishing').path).toBe('/afk/fishing')
    expect(afkGuideFor('Agility')).toBe(null)
  })
})
