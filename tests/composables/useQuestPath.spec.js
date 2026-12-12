// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'

const KEY = 'tickgains-planner-prefs-v1'
async function fresh() {
  vi.resetModules()
  return import('@/composables/useQuestPath')
}
const stored = () => JSON.parse(localStorage.getItem(KEY) || '{}')
beforeEach(() => localStorage.clear())

describe('quest goals', () => {
  it('starts with none, adds in order, and ignores a quest that is already a goal', async () => {
    const { useQuestPath } = await fresh()
    const q = useQuestPath()
    expect(q.goals.value).toEqual([])
    expect(q.add('monkey-madness-ii')).toBe(true)
    expect(q.add('dragon-slayer-ii')).toBe(true)
    expect(q.add('monkey-madness-ii')).toBe(false)
    expect(q.goals.value.map((g) => g.target)).toEqual(['monkey-madness-ii', 'dragon-slayer-ii'])
    expect(stored().questGoals).toHaveLength(2)
  })

  it('stops at the limit', async () => {
    const { useQuestPath, MAX_GOALS } = await fresh()
    const q = useQuestPath()
    for (let i = 0; i < MAX_GOALS; i++) expect(q.add(`quest-${i}`)).toBe(true)
    expect(q.full.value).toBe(true)
    expect(q.add('one-too-many')).toBe(false)
    expect(q.goals.value).toHaveLength(MAX_GOALS)
  })

  it('removes one goal and keeps the rest, with their own ticked levels', async () => {
    const { useQuestPath } = await fresh()
    const q = useQuestPath()
    q.add('a')
    q.add('b')
    q.tick('a', 'Slayer:69', true)
    q.tick('b', 'Hunter:60', true)
    q.remove('a')
    expect(q.goals.value.map((g) => g.target)).toEqual(['b'])
    expect([...q.tickedFor('b')]).toEqual(['Hunter:60'])
    expect([...q.tickedFor('a')]).toEqual([])
    q.tick('b', 'Hunter:60', false)
    expect([...q.tickedFor('b')]).toEqual([])
    q.remove('b')
    expect(stored().questGoals).toBeUndefined()
  })

  it('reads the single quest the first version kept as the first goal, and saves it in the new place', async () => {
    localStorage.setItem(KEY, JSON.stringify({ questPath: { target: 'monkey-madness-ii', ticks: ['Slayer:69'] }, trackerSetupHidden: true }))
    const { useQuestPath } = await fresh()
    const q = useQuestPath()
    expect(q.goals.value).toEqual([{ target: 'monkey-madness-ii', ticks: ['Slayer:69'] }])
    q.add('dragon-slayer-ii')
    expect(stored().questPath).toBeUndefined()
    expect(stored().questGoals).toHaveLength(2)
    expect(stored().trackerSetupHidden).toBe(true)
  })

  it('ignores damaged stored goals', async () => {
    localStorage.setItem(KEY, JSON.stringify({ questGoals: [null, { target: '' }, { target: 'a', ticks: [1, 'x'] }, { target: 'a' }, 5] }))
    const { useQuestPath } = await fresh()
    expect(useQuestPath().goals.value).toEqual([{ target: 'a', ticks: ['x'] }])
  })
})
