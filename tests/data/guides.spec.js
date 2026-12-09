import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CARD_WINDOWS } from '@/data/guides/cards'
import { describe, it, expect } from 'vitest'
import { GUIDES, guideBySlug } from '@/data/guides'
import { onMap, project } from '@/data/guides/baseMap'
import { FARM_PATCHES } from '@/data/farmingRuns'
import { getMethod } from '@/data/trainingMethods'
import { parseRequirementText } from '@/data/methodRequirements'

// The wiki's totals for each kind of farming patch (Herb patch, Tree patch, Fruit tree patch, Special patches).
const WIKI_TOTALS = { herb: 10, tree: 7, fruit: 7, hardwood: 5, calquat: 3, celastrus: 1, redwood: 1 }

describe('skill guides', () => {
  it('has unique slugs and finds a guide by slug', () => {
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length)
    expect(guideBySlug('Farming')?.skill).toBe('Farming')
    expect(guideBySlug('nope')).toBeNull()
  })

  it('puts every spot on the map, with a unique id and name, and no two pins on top of each other', () => {
    for (const g of GUIDES) {
      expect(new Set(g.spots.map((s) => s.id)).size).toBe(g.spots.length)
      for (const s of g.spots) {
        expect(onMap(s.x, s.y), `${g.slug}/${s.id} is off the map`).toBe(true)
      }
      for (let i = 0; i < g.spots.length; i++) {
        for (let j = i + 1; j < g.spots.length; j++) {
          const [ax, ay] = project(g.spots[i].x, g.spots[i].y)
          const [bx, by] = project(g.spots[j].x, g.spots[j].y)
          expect(Math.hypot(ax - bx, ay - by), `${g.spots[i].id} and ${g.spots[j].id} overlap`).toBeGreaterThan(25)
        }
      }
    }
  })

  it('names only real catalog methods, in the guide\'s own skill', () => {
    for (const g of GUIDES) {
      for (const s of [...g.spots, ...g.also]) {
        for (const id of s.methodIds || []) {
          const m = getMethod(id)
          expect(m, id).toBeTruthy()
          expect(m.skill).toBe(g.skill)
        }
      }
    }
  })

  it('makes every route of a guide out of its own spots', () => {
    for (const g of GUIDES) {
      const ids = new Set(g.spots.map((s) => s.id))
      for (const r of g.routes) for (const id of r.stops) expect(ids.has(id), `${g.slug} route ${r.id}: ${id}`).toBe(true)
    }
  })

  it('reads every requirement text', () => {
    for (const g of GUIDES) {
      for (const s of [...g.spots, ...g.also]) {
        if (s.requirements) expect(parseRequirementText(s.requirements).length, `${g.slug}/${s.id || s.name}`).toBeGreaterThan(0)
      }
    }
  })

  it('farming: patches are real kinds and add up to the wiki totals', () => {
    const g = guideBySlug('farming')
    const kinds = new Set(FARM_PATCHES.map((p) => p.id))
    const sum = {}
    for (const s of [...g.spots, ...g.also]) {
      for (const [kind, n] of Object.entries(s.patches)) {
        expect(kinds.has(kind), kind).toBe(true)
        sum[kind] = (sum[kind] || 0) + n
      }
    }
    expect(sum).toEqual(WIKI_TOTALS)
  })

  it('has a small world picture for the guides page', () => {
    expect(CARD_WINDOWS.world).toBeTruthy()
    const file = join(process.cwd(), 'public/maps/cards/world.webp')
    expect(existsSync(file), 'run node scripts/build-guide-thumbs.mjs').toBe(true)
    expect(statSync(file).size, 'too big for a tile').toBeLessThan(120 * 1024)
  })
})
