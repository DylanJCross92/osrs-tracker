import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The styles are global, so a class used by both pages restyles both. This once put the Wrapped landing page's spacing on the watchlist and hid its graphs.
const classes = (path) => {
  const template = readFileSync(resolve(process.cwd(), path), 'utf8').split('<script')[0]
  return new Set([...template.matchAll(/(?<![\w:-])class="([^"{]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => c.startsWith('wl')))
}

describe('watchlist class names', () => {
  it('are not reused by the Wrapped landing page', () => {
    const watchlist = classes('src/components/WatchlistCard.vue')
    const landing = classes('src/views/WrappedLandingView.vue')
    expect(watchlist.size).toBeGreaterThan(0)
    expect(landing.size).toBeGreaterThan(0)
    expect([...watchlist].filter((c) => landing.has(c))).toEqual([])
  })
})
