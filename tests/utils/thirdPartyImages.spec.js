import { describe, expect, it } from 'vitest'
import { gameImage } from '@/utils/gameImage'

// No page may load a picture from another site: the game's pictures come from our own copies (server/src/services/imageStore.service.js).
const files = { ...import.meta.glob('/src/**/*.{js,vue,css}', { query: '?raw', import: 'default', eager: true }), ...import.meta.glob('/index.html', { query: '?raw', import: 'default', eager: true }) }
const OUTSIDE = /runescape\.wiki\/images|runescape\.com\/img|Special:FilePath|https?:\/\/(?!tickgains\.com|www\.w3\.org)[^'"`\s)]+\.(png|jpe?g|gif|webp|svg)\b/i

describe('pictures', () => {
  it('are never loaded from another site', () => {
    expect(Object.keys(files).length).toBeGreaterThan(100)
    expect(Object.entries(files).filter(([, text]) => OUTSIDE.test(text)).map(([path]) => path)).toEqual([])
  })

  it('are asked for from this site', () => {
    expect(gameImage('wiki', 'Amulet of glory(4).png')).toMatch(/\/api\/images\/wiki\/Amulet_of_glory\(4\)\.png$/)
  })
})
