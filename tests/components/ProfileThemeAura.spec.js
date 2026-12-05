// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import ProfileThemeAura from '@/components/profile/ProfileThemeAura.vue'
import { AURA, auraItems } from '@/data/themeAuras'
import { THEMES, themeByKey } from '@/data/profileThemes'
import { drawItems } from '@/data/themeScenes'
import { signatureOf } from '@/data/themeSignatures'

const aura = (key) => mount(ProfileThemeAura, { props: { theme: themeByKey(key) } })

describe('the mark a theme leaves on the picture', () => {
  it('gives every theme something of its own, in words and in pictures', () => {
    const seen = new Map()
    for (const theme of THEMES) {
      const items = auraItems(theme)
      expect(items.length, theme.key).toBeGreaterThan(2)
      expect(signatureOf(theme), theme.key).toBeTruthy()
      // Apart from the colours: no two kinds of theme draw the same thing in the same places.
      const drawing = JSON.stringify(drawItems(items).map((i) => [i.transform, i.paths.map((p) => p.d)]))
      const kind = theme.skill ? `${theme.skill}:${theme.group}` : theme.key
      expect(seen.get(drawing), `${kind} looks like another`).toBeUndefined()
      seen.set(drawing, kind)
    }
  })

  it('keeps to the margin around the picture', () => {
    const { size, edge } = AURA
    const inside = (x, y) => x >= edge + 6 && x <= size - edge - 6 && y >= edge + 6 && y <= size - edge - 6
    for (const theme of THEMES) {
      for (const it of auraItems(theme)) {
        const scale = it.scale || 1
        const [w, h] = [it.sprite[0].length * scale, it.sprite.length * scale]
        expect(inside(it.x + w / 2, it.y + h / 2), `${theme.key} at ${it.x},${it.y}`).toBe(false)
      }
    }
  })

  it('never reaches past the right of its square, where the name begins', () => {
    for (const theme of THEMES) {
      for (const it of auraItems(theme)) {
        const right = it.x + it.sprite[0].length * (it.scale || 1) + Math.max(0, it.dx || 0)
        expect(right, `${theme.key} at ${it.x},${it.y}`).toBeLessThanOrEqual(AURA.size + 1.001)
      }
    }
  })

  it('puts a frame and moving art on the picture, with no level or label over it', () => {
    for (const key of ['skill99:Mining', 'skill200:Mining', 'firekeeper', 'billion', 'maxed', 'plum']) {
      const w = aura(key)
      expect(w.find('.ph-aura-frame').exists(), key).toBe(true)
      expect(w.findAll('.ph-aura-art path').length, key).toBeGreaterThan(2)
      expect(w.text(), key).toBe('')
      expect(w.find('img').exists(), key).toBe(false)
    }
  })
})
