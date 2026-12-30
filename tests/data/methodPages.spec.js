import { describe, expect, it } from 'vitest'
import { allMethodPages, methodHubs } from '@/data/methodPages'
import { TRAINING_METHODS } from '@/data/trainingMethods'

describe('training method pages', () => {
  const pages = allMethodPages()

  it('has a page for the catalog methods, with unique addresses', () => {
    expect(pages.length).toBeGreaterThan(300)
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length)
    for (const p of pages) expect(p.path).toMatch(/^\/methods\/[a-z0-9-]+\/[a-z0-9-]+$/)
  })

  it('leaves out the hitpoints copies of combat methods', () => {
    const hp = pages.filter((p) => p.skill === 'Hitpoints')
    expect(hp.length).toBeLessThan(TRAINING_METHODS.filter((m) => m.skill === 'Hitpoints').length)
  })

  it('gives each page a rate, a title and a description a search result can show', () => {
    for (const p of pages) {
      expect(p.rateText).toBeTruthy()
      expect(p.title).toContain(p.name)
      expect(p.description.length).toBeGreaterThan(60)
      expect(p.faq.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('titles each page "OSRS [method] Guide" with a different title every time, and keeps descriptions within a result', () => {
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    for (const p of pages) {
      expect(p.title).toMatch(/^OSRS .+ Guide( \u2013 XP (per Hour|Rates)( & (GP Cost|Profit))?)? \| TickGains$/)
      expect(p.description.length).toBeLessThanOrEqual(160)
    }
    expect(pages.find((p) => p.id === 'crafting-glassblowing')?.title ?? pages.find((p) => /glassblowing/i.test(p.name)).title).toMatch(/^OSRS Glassblowing Guide \u2013 XP per Hour/)
  })

  it('adds up the hours for the levels a method covers', () => {
    const chins = pages.find((p) => p.id === 'hunter-carnivorous-chins')
    expect(chins.rows[0].from).toBe(63)
    expect(chins.rows.at(-1).to).toBe(99)
    expect(chins.ladder.length).toBeGreaterThan(1)
    expect(chins.totalHoursText).toMatch(/h/)
    expect(chins.alternatives.every((a) => a.path !== chins.path)).toBe(true)
  })

  it('groups the pages into one hub per skill, in level order', () => {
    const hubs = methodHubs(pages)
    expect(hubs.find((h) => h.slug === 'farming').methods.length).toBeGreaterThan(0)
    for (const h of hubs) expect(h.methods.map((m) => m.minLevel)).toEqual([...h.methods.map((m) => m.minLevel)].sort((a, b) => a - b))
  })
})
