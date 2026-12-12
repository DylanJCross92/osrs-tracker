// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

async function fresh() {
  localStorage.clear()
  vi.resetModules()
  const toast = (await import('@/composables/useToast')).useToast()
  return { r: (await import('@/composables/useRequirements')).useRequirements(), toast }
}

describe('marking a quest done', () => {
  beforeEach(() => localStorage.clear())

  it('also marks the quests it needs first, and says so', async () => {
    const { r, toast } = await fresh()
    r.setQuestDone('A Night at the Theatre', true)
    for (const name of ['A Night at the Theatre', 'A Taste of Hope', 'Nature Spirit', 'Priest in Peril', 'The Restless Ghost']) expect(r.questState(name)).toBe('have')
    expect(toast.toastState.visible).toBe(true)
    expect(toast.toastState.message).toMatch(/Also marked \d+ quests it needs first as done/)
  })

  it('leaves the quests it needs alone when it is un-marked', async () => {
    const { r } = await fresh()
    r.setQuestDone('A Night at the Theatre', true)
    r.setQuestDone('A Night at the Theatre', false)
    expect(r.questState('A Night at the Theatre')).not.toBe('have')
    expect(r.questState('A Taste of Hope')).toBe('have')
  })

  it('clears every quest that needs a quest when that quest is un-marked, and says so', async () => {
    const { r, toast } = await fresh()
    r.setQuestDone('A Night at the Theatre', true)
    r.setQuestDone('Nature Spirit', false)
    expect(r.questState('Nature Spirit')).not.toBe('have')
    expect(r.questState('A Taste of Hope')).not.toBe('have')
    expect(r.questState('A Night at the Theatre')).not.toBe('have')
    expect(r.questState('Priest in Peril')).toBe('have')
    expect(toast.toastState.message).toMatch(/Also marked .*A Taste of Hope.* as not done, since they need it/)
  })

  it('stays quiet for a quest that needs nothing', async () => {
    const { r, toast } = await fresh()
    r.setQuestDone("Cook's Assistant", true)
    expect(r.questState("Cook's Assistant")).toBe('have')
    expect(toast.toastState.visible).toBe(false)
  })
})
