import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { METHOD_ICONS, methodIconSrc } from '../../src/data/methodIcons.js'
import { TRAINING_METHODS } from '../../src/data/trainingMethods.js'

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

describe('method icons', () => {
  it('gives every training method a picture', () => {
    const missing = TRAINING_METHODS.filter((m) => !METHOD_ICONS[m.id]).map((m) => m.id)
    expect(missing).toEqual([])
  })

  it('only names methods that exist', () => {
    const ids = new Set(TRAINING_METHODS.map((m) => m.id))
    expect(Object.keys(METHOD_ICONS).filter((id) => !ids.has(id))).toEqual([])
  })

  it('points every method at a real, small PNG file', () => {
    const problems = []
    for (const file of new Set(Object.values(METHOD_ICONS))) {
      const path = `public/icons/methods/${file}`
      if (!existsSync(path)) {
        problems.push(`${file}: missing`)
        continue
      }
      const bytes = readFileSync(path)
      if (!bytes.subarray(0, 8).equals(PNG_MAGIC)) problems.push(`${file}: not a PNG`)
      else if (bytes.readUInt32BE(16) > 64 || bytes.readUInt32BE(20) > 64) problems.push(`${file}: bigger than 64px`)
    }
    expect(problems).toEqual([])
  })

  it('builds the address a method picture is served from', () => {
    expect(methodIconSrc({ id: 'attack-gemstone-crab' })).toBe('/icons/methods/gemstone_crab_icon.png')
    expect(methodIconSrc({ id: 'attack-crabs' })).toBe('/icons/methods/crab_claw.png')
    expect(methodIconSrc({ id: 'nope' })).toBeNull()
  })

  it('tells the crab spots apart', () => {
    const icon = (id) => METHOD_ICONS[id]
    expect(new Set([icon('attack-crabs'), icon('attack-sand-crabs'), icon('attack-gemstone-crab')]).size).toBe(3)
  })
})
