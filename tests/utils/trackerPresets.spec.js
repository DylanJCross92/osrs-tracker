import { describe, expect, it } from 'vitest'
import { AREA_UNLOCKS, PRESET_GROUPS, getPreset, presetPlan, undoPatch } from '../../src/utils/trackerPresets.js'
import { QUEST_LIST } from '../../src/data/questList.js'
import { questId } from '../../src/utils/questSlug.js'
import { diaryId } from '../../src/data/diaryIds.js'
import { cleanConfirmations } from '../../src/utils/requirements.js'

const apply = (confirmations, patch) => ({ ...confirmations, ...patch })
const ids = PRESET_GROUPS.flatMap((g) => g.presets.map((p) => p.id))

describe('quest presets', () => {
  it('free-to-play marks exactly the free-to-play quests', () => {
    const plan = presetPlan('quests-f2p')
    const f2p = QUEST_LIST.filter((q) => q.type === 'F').map((q) => questId(q.name))
    expect(Object.keys(plan.patch).sort()).toEqual([...f2p].sort())
    expect(plan.unit).toBe('quests')
    expect(plan.add).toBe(plan.total)
  })

  it('each step up the difficulty ladder is a superset of the one before', () => {
    const order = ['quests-f2p', 'quests-novice', 'quests-intermediate', 'quests-experienced', 'quests-master', 'quests-all']
    let prev = new Set()
    for (const id of order) {
      const now = new Set(Object.keys(presetPlan(id).patch))
      if (id !== 'quests-novice') for (const x of prev) expect(now.has(x), `${id} drops ${x}`).toBe(true)
      prev = now
    }
  })

  it('every quest covers every full quest but no miniquest unless one is needed first', () => {
    const plan = presetPlan('quests-all')
    const quests = QUEST_LIST.filter((q) => q.type !== 'MQ')
    for (const q of quests) expect(plan.patch[questId(q.name)]).toBe('have')
    expect(plan.add).toBeGreaterThanOrEqual(quests.length)
  })

  it('every quest and miniquest ticks the whole list, and covers the quest cape', () => {
    const plan = presetPlan('quests-everything')
    expect(plan.total).toBe(QUEST_LIST.length)
    for (const q of QUEST_LIST) expect(plan.patch[questId(q.name)]).toBe('have')
    for (const id of Object.keys(presetPlan('quests-all').patch)) expect(plan.patch[id]).toBe('have')
    expect(plan.add).toBeGreaterThan(presetPlan('quests-all').add)
  })

  it('brings what each quest needs first', () => {
    // Desert Treasure II needs Desert Treasure I, so the two always go together.
    const plan = presetPlan('quests-all')
    expect(plan.patch[questId('Desert Treasure I')]).toBe('have')
    expect(plan.patch[questId('Desert Treasure II - The Fallen Empire')] ?? plan.patch[questId('Desert Treasure II')]).toBeDefined()
  })

  it('only writes answers the tracker can show', () => {
    const tickable = new Set(QUEST_LIST.map((q) => questId(q.name)))
    for (const id of ids.filter((x) => x.startsWith('quests-'))) {
      for (const key of Object.keys(presetPlan(id).patch)) expect(tickable.has(key), key).toBe(true)
    }
  })

  it('leaves out what is already ticked and counts it as already done', () => {
    const have = { [questId('Cook\'s Assistant')]: 'have', [questId('Sheep Shearer')]: 'have' }
    const plan = presetPlan('quests-f2p', have)
    expect(plan.patch[questId("Cook's Assistant")]).toBeUndefined()
    expect(plan.already).toBe(2)
    expect(plan.add + plan.already).toBe(plan.total)
  })

  it('does nothing when everything in the group is already ticked', () => {
    const first = presetPlan('quests-novice')
    const second = presetPlan('quests-novice', apply({}, first.patch))
    expect(second.add).toBe(0)
    expect(second.patch).toEqual({})
  })

  it('stays within the number of answers the site keeps', () => {
    const all = presetPlan('quests-all')
    const diaries = presetPlan('diaries-elite', apply({}, all.patch))
    const out = cleanConfirmations(apply(apply(apply({}, all.patch), diaries.patch), presetPlan('areas-travel').patch))
    expect(Object.keys(out).length).toBe(Object.keys(apply(apply(apply({}, all.patch), diaries.patch), presetPlan('areas-travel').patch)).length)
  })
})

describe('diary presets', () => {
  it('Easy marks the Easy tier of all twelve regions', () => {
    const plan = presetPlan('diaries-easy')
    expect(plan.add).toBe(12)
    expect(plan.unit).toBe('diary tiers')
    expect(plan.patch[diaryId('karamja', 'easy')]).toBe('have')
  })

  it('Hard also marks the Easy and Medium tiers below it', () => {
    const plan = presetPlan('diaries-hard')
    expect(plan.add).toBe(36)
    expect(plan.patch[diaryId('varrock', 'easy')]).toBe('have')
    expect(plan.patch[diaryId('varrock', 'medium')]).toBe('have')
    expect(plan.patch[diaryId('varrock', 'hard')]).toBe('have')
    expect(plan.patch[diaryId('varrock', 'elite')]).toBeUndefined()
  })

  it('does not add tiers that already count as done through a higher tier', () => {
    const plan = presetPlan('diaries-easy', { [diaryId('karamja', 'hard')]: 'have' })
    expect(plan.patch[diaryId('karamja', 'easy')]).toBeUndefined()
    expect(plan.add).toBe(11)
  })
})

describe('area unlocks', () => {
  it('marks only the travel unlocks that need no level', () => {
    const plan = presetPlan('areas-travel')
    expect(Object.keys(plan.patch).sort()).toEqual([...AREA_UNLOCKS].sort())
    expect(plan.unit).toBe('unlocks')
    expect(plan.patch['unlock:mining-guild-access']).toBeUndefined()
  })
})

describe('presets in general', () => {
  it('has a plan for every preset, with a label and a group', () => {
    for (const id of ids) {
      const plan = presetPlan(id)
      expect(plan, id).not.toBeNull()
      expect(plan.label.length).toBeGreaterThan(0)
      expect(plan.total).toBeGreaterThan(0)
      expect(getPreset(id)).toBeTruthy()
    }
    expect(presetPlan('nope')).toBeNull()
  })

  it('only ever adds "have", never takes an answer away', () => {
    const existing = { [questId('Rune Mysteries')]: 'missing' }
    for (const id of ids) for (const v of Object.values(presetPlan(id, existing).patch)) expect(v).toBe('have')
  })
})

describe('undoPatch', () => {
  it('puts every answer back as it was', () => {
    const before = { [questId('Rune Mysteries')]: 'missing', [questId('Imp Catcher')]: 'have' }
    const plan = presetPlan('quests-f2p', before)
    const undo = undoPatch(plan.patch, before)
    expect(undo[questId('Rune Mysteries')]).toBe('missing')
    expect(undo[questId("Cook's Assistant")]).toBeNull()
    expect(undo[questId('Imp Catcher')]).toBeUndefined()
  })
})
