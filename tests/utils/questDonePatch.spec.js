import { describe, it, expect } from 'vitest'
import { questDonePatch, questUndonePatch } from '@/utils/questProgress'

describe('questDonePatch', () => {
  it('marks the quest and every quest it needs first, all the way back', () => {
    const { patch, extra } = questDonePatch('A Night at the Theatre', {})
    expect(patch['quest:a-night-at-the-theatre']).toBe('have')
    expect(patch['quest:a-taste-of-hope']).toBe('have')
    // Further back: A Taste of Hope needs Nature Spirit, which needs Priest in Peril, which needs The Restless Ghost.
    expect(patch['quest:nature-spirit']).toBe('have')
    expect(patch['quest:priest-in-peril']).toBe('have')
    expect(patch['quest:the-restless-ghost']).toBe('have')
    expect(extra).not.toContain('A Night at the Theatre')
    expect(extra).toContain('A Taste of Hope')
  })

  it('only reports as extra the quests that were not done already', () => {
    const { extra } = questDonePatch('A Night at the Theatre', { 'quest:a-taste-of-hope': 'have' })
    expect(extra).not.toContain('A Taste of Hope')
  })

  it('is just the quest when it needs nothing', () => {
    const { patch, extra } = questDonePatch('Cook\'s Assistant', {})
    expect(patch).toEqual({ "quest:cook's-assistant": 'have' })
    expect(extra).toEqual([])
  })

  it('still works for a quest it does not know', () => {
    expect(questDonePatch('Not A Quest', {})).toEqual({ patch: { 'quest:not-a-quest': 'have' }, extra: [] })
  })
})

describe('questUndonePatch', () => {
  it('clears the quest and every quest that needs it, however far up', () => {
    const done = { 'quest:a-night-at-the-theatre': 'have', 'quest:a-taste-of-hope': 'have', 'quest:nature-spirit': 'have', 'quest:the-restless-ghost': 'have' }
    const { patch, extra } = questUndonePatch('Nature Spirit', done)
    expect(patch['quest:nature-spirit']).toBeNull()
    expect(patch['quest:a-taste-of-hope']).toBeNull()
    expect(patch['quest:a-night-at-the-theatre']).toBeNull()
    // The quests it needs are not touched.
    expect(patch['quest:the-restless-ghost']).toBeUndefined()
    expect(patch['quest:priest-in-peril']).toBeUndefined()
    expect(extra).toEqual(expect.arrayContaining(['A Taste of Hope', 'A Night at the Theatre']))
    expect(extra).not.toContain('Nature Spirit')
  })

  it('is just the quest when nothing needs it, or it is not known', () => {
    expect(questUndonePatch('A Night at the Theatre', {}).extra).toEqual([])
    expect(questUndonePatch('Not A Quest', {})).toEqual({ patch: { 'quest:not-a-quest': null }, extra: [] })
  })
})
