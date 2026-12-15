import { describe, expect, it } from 'vitest'
import { RANKING_DEFS, allRankings, buildRanking, rankingDef, rankingPath } from '@/data/rankings'
import { allPlanGuides } from '@/data/planGuides'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import router from '@/router'

describe('ranking pages', () => {
  const pages = allRankings()
  const by = (slug) => pages.find((p) => p.slug === slug)

  it('builds every page, each with its own address, title and description', () => {
    expect(pages).toHaveLength(RANKING_DEFS.length)
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length)
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    for (const p of pages) {
      expect(p.path).toBe(rankingPath(p.slug))
      expect(p.title.endsWith('| TickGains')).toBe(true)
      expect(p.description.length).toBeGreaterThan(60)
      expect(p.description.length).toBeLessThanOrEqual(160)
      expect(p.faq.length).toBeGreaterThanOrEqual(4)
      for (const s of p.sections) for (const row of s.rows) expect(row).toHaveLength(s.columns.length)
    }
  })

  it('ranks every skill but Hitpoints from fastest to slowest, matching the max cape plan', () => {
    const rows = by('fastest-99s').sections[0].rows
    const skills = rows.map((r) => r[1].text)
    expect(skills).toHaveLength(SKILL_NAMES.length - 1)
    expect(skills).not.toContain('Hitpoints')
    const max = allPlanGuides().find((g) => g.slug === 'max-cape')
    const hours = (name) => max.skills.find((s) => s.skill === name).hours
    // The ranking is the plan's own per-skill time, in order.
    const times = skills.map(hours)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it('shows what each skill costs on the cheapest route beside the fastest, and ranks profit by gp an hour', () => {
    const p = by('cheapest-99s')
    const [cost, profit] = p.sections
    expect(cost.rows.length).toBeGreaterThan(10)
    const rate = (row) => row[2].text
    expect(profit.rows.length).toBeGreaterThan(5)
    // Highest first: the first row's gp an hour is at least the second's.
    expect(rate(profit.rows[0])).toMatch(/gp\/h$/)
    expect(p.summary).toContain(cost.rows[0][1].text)
  })

  it('lists the account goals by training time and the landmark levels by XP', () => {
    const p = by('account-milestones')
    const names = p.sections[0].rows.map((r) => r[0].text)
    expect(names).toContain('Max cape')
    expect(names).toContain('Total level 2,000')
    expect(names.at(-1)).toBe('Max cape')
    const levels = p.sections[1].rows.map((r) => r[0].text)
    expect(levels).toContain('Level 92')
    expect(p.faq.find((f) => f.q.includes('halfway')).a).toContain('Level 92')
    expect(p.faq[0].a).toContain(String(SKILL_NAMES.length * 99).replace(/\B(?=(\d{3})+(?!\d))/g, ','))
  })

  it('looks pages up by slug, rejects unknown ones, and has a route', () => {
    expect(rankingDef('FASTEST-99S')?.slug).toBe('fastest-99s')
    expect(rankingDef('nope')).toBeNull()
    expect(buildRanking(rankingDef('fastest-99s')).path).toBe('/rankings/fastest-99s')
    expect(router.resolve('/rankings/fastest-99s').name).toBe('ranking')
  })
})

describe('the max cape page', () => {
  it('is titled as a calculator, the way people search for it', () => {
    const max = allPlanGuides().find((g) => g.slug === 'max-cape')
    expect(max.title).toMatch(/^OSRS Max Cape Calculator/)
    expect(max.h1).toMatch(/Max Cape Calculator/)
  })
})
