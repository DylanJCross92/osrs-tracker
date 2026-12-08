import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { KNOWN_ROUTES, isKnownRoute } from '../../server/src/utils/knownRoutes.js'

describe('known routes', () => {
  it('lists every path the app router has (except dev pages and the catch-all)', () => {
    const src = readFileSync(path.resolve(process.cwd(), 'src/router/index.js'), 'utf-8')
    const paths = [...src.matchAll(/path:\s*'([^']+)'/g)].map((m) => m[1]).filter((p) => !p.startsWith('/dev/') && !p.includes('pathMatch'))
    expect(paths.length).toBeGreaterThan(30)
    for (const p of paths) expect(KNOWN_ROUTES, p).toContain(p)
  })

  it('matches real addresses', () => {
    for (const p of ['/', '/planner', '/planner/abc', '/planner/abc/edit/Farming', '/player/Zezima', '/player/Zezima/records', '/player/Zezima/records/xp', '/methods', '/methods/farming', '/methods/farming/farming-runs', '/calculators/farming/1-to-99', '/compare', '/compare/a/b', '/campfires', '/campfires/mining']) {
      expect(isKnownRoute(p), p).toBe(true)
    }
  })

  it('does not match made-up addresses', () => {
    for (const p of ['/nonexistent-page', '/player', '/player/a/b/c/d/e/f', '/methods/a/b/c', '/calculators/a/b/c', '/wp-admin', '/index.php']) {
      expect(isKnownRoute(p), p).toBe(false)
    }
  })
})
