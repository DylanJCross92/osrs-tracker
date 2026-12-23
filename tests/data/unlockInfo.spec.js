import { describe, it, expect } from 'vitest'
import { UNLOCK_INFO } from '@/data/unlockInfo'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { requirementsFor } from '@/data/methodRequirements'

describe('unlock info', () => {
  const used = new Set(TRAINING_METHODS.flatMap((m) => requirementsFor(m).map((r) => r.id)))

  it('is keyed by requirements that really exist, so a typo does not silently do nothing', () => {
    for (const id of Object.keys(UNLOCK_INFO)) expect(used.has(id), id).toBe(true)
  })

  it('has a sentence and a wiki page for each', () => {
    for (const [id, v] of Object.entries(UNLOCK_INFO)) {
      expect(v.how.length, id).toBeGreaterThan(5)
      expect(v.url, id).toMatch(/^https:\/\/oldschool\.runescape\.wiki\/w\//)
    }
  })

  it('puts the explanation on the requirement a method shows', () => {
    const zeah = requirementsFor(TRAINING_METHODS.find((m) => m.name === 'Sand Crabs')).find((r) => r.id === 'unlock:zeah-access')
    expect(zeah.how).toMatch(/Port Sarim/)
    expect(zeah.url).toContain('Great_Kourend')
  })

  it('leaves quest-backed unlocks with their quests too', () => {
    const withBoth = TRAINING_METHODS.flatMap((m) => requirementsFor(m)).filter((r) => r.quests?.length)
    expect(withBoth.length).toBeGreaterThan(0)
  })
})

describe('requirements that need nothing to confirm', () => {
  it('turns a guild that only wants a level into that level, so nobody is asked about it', () => {
    const iron = requirementsFor(TRAINING_METHODS.find((m) => m.id === 'mining-guild-iron'))
    expect(iron.some((r) => r.kind === 'unlock')).toBe(false)
    const sharks = requirementsFor(TRAINING_METHODS.find((m) => m.id === 'fishing-sharks'))
    // The guild only wants 68; sharks themselves need 76, which is the method's own level, so no separate need is listed.
    expect(sharks.some((r) => r.kind === 'skill')).toBe(false)
    expect(sharks.some((r) => r.kind === 'unlock')).toBe(false)
  })

  it('shows a place nothing gates as a note, never a question', () => {
    const crabs = requirementsFor(TRAINING_METHODS.find((m) => m.name === 'Sand Crabs'))
    const zeah = crabs.find((r) => r.id === 'unlock:zeah-access')
    expect(zeah.kind).toBe('note')
  })
})
