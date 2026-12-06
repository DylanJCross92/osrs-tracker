// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

async function fresh(saved = {}) {
  localStorage.clear()
  for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, JSON.stringify(v))
  vi.resetModules()
  return (await import('@/composables/useRequirements')).useRequirements()
}

describe('the quests a character has done', () => {
  beforeEach(() => localStorage.clear())

  it('gives the answers from before characters existed to the first character, and a new one starts empty', async () => {
    const r = await fresh({ 'tickgains-planner-requirements-v1': { 'quest:rune-mysteries': 'have' } })
    expect(r.confirmations.value['quest:rune-mysteries']).toBe('have')
    r.setCharacter('Main Guy')
    expect(r.confirmations.value['quest:rune-mysteries']).toBe('have')
    r.setCharacter('Alt Guy')
    expect(r.confirmations.value['quest:rune-mysteries']).toBeUndefined()
    r.setQuestDone('Cook\'s Assistant', true)
    expect(r.questState("Cook's Assistant")).toBe('have')
    r.setCharacter('Main Guy')
    expect(r.questState("Cook's Assistant")).toBeNull()
    expect(r.confirmations.value['quest:rune-mysteries']).toBe('have')
  })

  it('saves under the same key and remembers whose answers they are', async () => {
    const r = await fresh()
    r.setCharacter('Khint')
    r.setQuestDone('Rune Mysteries', true)
    await nextTick()
    expect(JSON.parse(localStorage.getItem('tickgains-planner-requirements-v1'))['pc:khint:quest:rune-mysteries']).toBe('have')
    expect(JSON.parse(localStorage.getItem('tickgains-requirements-character'))).toBe('khint')
    const again = await fresh({ 'tickgains-planner-requirements-v1': { 'pc:khint:quest:rune-mysteries': 'have' }, 'tickgains-requirements-character': 'khint' })
    expect(again.character.value).toBe('khint')
    expect(again.confirmations.value['quest:rune-mysteries']).toBe('have')
  })

  it('copies one character\'s answers to another, and ignores an empty name', async () => {
    const r = await fresh()
    r.setCharacter('Main')
    r.setQuestDone('Rune Mysteries', true)
    r.setCharacter('')
    expect(r.character.value).toBe('main')
    r.setCharacter('Alt')
    expect(r.confirmations.value['quest:rune-mysteries']).toBeUndefined()
    r.copyAnswersFrom('main')
    expect(r.confirmations.value['quest:rune-mysteries']).toBe('have')
    expect(r.characters.value).toContain('main')
  })

  it('clearing a character\'s answers leaves the others alone', async () => {
    const r = await fresh()
    r.setCharacter('Main')
    r.setQuestDone('Rune Mysteries', true)
    r.setCharacter('Alt')
    r.setQuestDone('Imp Catcher', true)
    r.clearAnswers()
    expect(r.questStats.value.done).toBe(0)
    r.setCharacter('Main')
    expect(r.questStats.value.done).toBe(1)
  })
})
