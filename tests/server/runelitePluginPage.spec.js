import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { RUNELITE_PLUGIN as P } from '../../src/data/runelitePlugin'
import { fitDescription, fitTitle } from '../../server/src/utils/seoText.js'
import { KNOWN_ROUTES } from '../../server/src/utils/knownRoutes.js'

describe('the RuneLite plugin page for search', () => {
  it('has a title and description that a search result shows whole', () => {
    expect(fitTitle(P.title)).toBe(P.title)
    expect(fitDescription(P.description)).toBe(P.description)
    expect(P.title).toContain('RuneLite')
    expect(P.h1).toContain('RuneLite')
  })

  it('says it is not out yet, everywhere a search result or a visitor first reads', () => {
    expect(P.live).toBe(false)
    expect(P.badge).toBe('Coming soon')
    expect(P.title.toLowerCase()).toContain('coming soon')
    expect(P.description.toLowerCase()).toContain('coming soon')
    expect(P.status.toLowerCase()).toContain('not on the plugin hub yet')
  })

  it('shows where the plugin is up to as four steps, on one of them', () => {
    expect(P.stages).toHaveLength(4)
    expect(Number.isInteger(P.stage) && P.stage >= 0 && P.stage < P.stages.length).toBe(true)
    for (const s of P.stages) expect(s.title && s.text).toBeTruthy()
  })

  it('describes the five things the plugin does, each with a short line for small mentions', () => {
    expect(P.features.map((f) => f.key)).toEqual(['quests', 'claim', 'rename', 'timers', 'stats'])
    for (const f of P.features) {
      expect(f.title && f.text && f.soon, f.key).toBeTruthy()
      expect(f.soon, f.key).toMatch(/\bwill\b/)
    }
  })

  it('lists what is sent and what never is, and every question has an answer', () => {
    expect(P.private.sends.length).toBeGreaterThanOrEqual(4)
    expect(P.private.never).toEqual(expect.arrayContaining(['Your password or Jagex login']))
    expect(P.faq.every((f) => f.q && f.a)).toBe(true)
    expect(P.faq[0].q).toContain('When will')
  })

  it('is a known page, in the router, and the server reads what the build writes', () => {
    expect(P.path).toBe('/runelite')
    expect(KNOWN_ROUTES).toContain(P.path)
    expect(readFileSync(path.resolve(process.cwd(), 'src/router/index.js'), 'utf-8')).toContain("name: 'runelitePlugin'")
    expect(readFileSync(path.resolve(process.cwd(), 'vite.config.js'), 'utf-8')).toContain('runelite-plugin.json')
    expect(readFileSync(path.resolve(process.cwd(), 'server/src/index.js'), 'utf-8')).toContain("readBuilt('runelite-plugin.json'")
  })
})
