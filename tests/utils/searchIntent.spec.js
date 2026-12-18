import { describe, expect, it } from 'vitest'
import { searchIntent } from '@/utils/searchIntent'
import { trainingLabel, trainingPicks } from '@/utils/trainingPicks'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { parseTypedGoals } from '@/utils/typedGoals'

const training = (over = {}) => ({ kind: 'training', afk: false, profit: false, cheap: false, fast: false, skills: [], ...over })

describe('searchIntent', () => {
  it('reads asks for a kind of training, with or without a skill', () => {
    expect(searchIntent('afk training')).toEqual(training({ afk: true }))
    expect(searchIntent('AFK mining')).toEqual(training({ afk: true, skills: ['Mining'] }))
    expect(searchIntent('low effort wc xp')).toEqual(training({ afk: true, skills: ['Woodcutting'] }))
    expect(searchIntent('money making')).toEqual(training({ profit: true }))
    expect(searchIntent('how to make money')).toEqual(training({ profit: true }))
    expect(searchIntent('ways to make money')).toEqual(training({ profit: true }))
    expect(searchIntent('fast ranged xp')).toEqual(training({ fast: true, skills: ['Ranged'] }))
    expect(searchIntent('cheap prayer training')).toEqual(training({ cheap: true, skills: ['Prayer'] }))
    expect(searchIntent('afk melee').skills).toEqual(['Attack', 'Strength', 'Defence'])
  })

  it('reads asks for quests and items', () => {
    expect(searchIntent('easy quests')).toEqual({ kind: 'quests', difficulty: 'easy', length: null })
    expect(searchIntent('short quests')).toEqual({ kind: 'quests', difficulty: null, length: 'short' })
    expect(searchIntent('rare drops')).toEqual({ kind: 'items', order: 'hard' })
    expect(searchIntent('easiest items')).toEqual({ kind: 'items', order: 'easy' })
  })

  it('leaves names, goals and half-typed words to the ordinary search', () => {
    for (const text of ['', 'mining', 'twisted bow', 'dragon slayer', 'fast', 'free', 'quests', 'items', '93 ranged', 'af']) expect(searchIntent(text), text).toBeNull()
    expect(parseTypedGoals('afk training')).toBeNull()
  })
})

describe('trainingPicks', () => {
  const pick = (text, over = {}) => trainingPicks(searchIntent(text), { skills: SKILL_NAMES, account: { members: true }, ...over })
  const levels = Object.fromEntries(SKILL_NAMES.map((s) => [s, 70]))

  it('gives one idle way for each skill that has one at these levels', () => {
    const picks = pick('afk training', { levels })
    expect(picks.length).toBeGreaterThan(5)
    expect(new Set(picks.map((p) => p.skill)).size).toBe(picks.length)
    expect(picks.every((p) => p.method.intensity === 'AFK' && p.method.minLevel <= 70 && !p.later)).toBe(true)
  })

  it('lists every way for a named skill, the ones usable now first', () => {
    const picks = pick('afk woodcutting', { levels })
    expect(picks.every((p) => p.skill === 'Woodcutting')).toBe(true)
    const later = picks.map((p) => p.later)
    expect(later).toEqual([...later].sort())
    expect(picks.some((p) => p.later)).toBe(true)
  })

  it('keeps money making to what pays, best first', () => {
    const picks = pick('money making', { levels })
    expect(picks.length).toBeGreaterThan(2)
    expect(picks.every((p) => p.gp > 0)).toBe(true)
    expect(picks.map((p) => p.gp)).toEqual([...picks.map((p) => p.gp)].sort((a, b) => b - a))
  })

  it('keeps a free-to-play account to free methods', () => {
    const picks = pick('afk training', { levels, account: { members: false } })
    expect(picks.some((p) => p.skill === 'Herblore')).toBe(false)
  })

  it('heads the list with what was asked', () => {
    expect(trainingLabel(searchIntent('afk training'))).toBe('AFK training')
    expect(trainingLabel(searchIntent('money making'))).toBe('Money-making training')
    expect(trainingLabel(searchIntent('fast mining xp'))).toBe('Fastest Mining training')
  })
})
