import { describe, expect, it } from 'vitest'
import { MAX_CUSTOM_METHODS, cleanSavedMethods, isSaved, mergeSavedMethods, removeMethod, saveMethod, savedFor } from '@/utils/customMethods'

const at = (n) => `2026-12-${String(10 + n).padStart(2, '0')}T00:00:00.000Z`
const save = (list, skill, custom, n = 1) => saveMethod(list, skill, custom, { id: `m${n}${skill.length}`, now: at(n) })
const iron = { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000 }

describe('saving a custom method', () => {
  it('adds it for the skill, with its figures cleaned', () => {
    const list = save([], 'Mining', { name: '  My   iron spot!! ', xpPerHour: '45000.9', gpPerHour: '' })
    expect(list).toEqual([{ id: 'm16', skill: 'Mining', name: 'My iron spot', xpPerHour: 45_000, gpPerHour: null, addedAt: at(1) }])
  })
  it('needs a name, xp an hour and a real skill', () => {
    expect(save([], 'Mining', { name: '', xpPerHour: 1000 })).toEqual([])
    expect(save([], 'Mining', { name: 'x', xpPerHour: 0 })).toEqual([])
    expect(save([], 'Nonsense', iron)).toEqual([])
  })
  it('updates the figures when the skill already has one by that name, keeping its place', () => {
    let list = save([], 'Mining', iron, 1)
    list = save(list, 'Mining', { ...iron, name: 'MY IRON SPOT', xpPerHour: 50_000 }, 2)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: 'm16', name: 'MY IRON SPOT', xpPerHour: 50_000, addedAt: at(1) })
  })
  it('lets two skills use the same name', () => {
    const list = save(save([], 'Mining', iron, 1), 'Smithing', iron, 2)
    expect(list).toHaveLength(2)
    expect(savedFor(list, 'Smithing')).toHaveLength(1)
  })
  it('drops the oldest at the limit', () => {
    let list = []
    for (let i = 0; i < MAX_CUSTOM_METHODS + 3; i++) list = saveMethod(list, 'Mining', { name: `Spot ${i}`, xpPerHour: 1000 + i }, { id: `id${i}`, now: at(1) })
    expect(list).toHaveLength(MAX_CUSTOM_METHODS)
    expect(list[0].name).toBe('Spot 3')
  })
})

describe('the list', () => {
  const list = save(save(save([], 'Mining', iron, 1), 'Mining', { name: 'Blast', xpPerHour: 60_000, gpPerHour: 5000 }, 2), 'Smithing', { name: 'Cannonballs', xpPerHour: 30_000 }, 3)
  it('shows a skill\'s methods newest first', () => {
    expect(savedFor(list, 'Mining').map((m) => m.name)).toEqual(['Blast', 'My iron spot'])
  })
  it('knows whether a method is already in it, by name and figures', () => {
    expect(isSaved(list, 'Mining', iron)).toBe(true)
    expect(isSaved(list, 'Mining', { ...iron, xpPerHour: 46_000 })).toBe(false)
    expect(isSaved(list, 'Smithing', iron)).toBe(false)
    expect(isSaved(list, 'Mining', { name: '', xpPerHour: 45_000 })).toBe(false)
  })
  it('removes one by id', () => {
    const id = savedFor(list, 'Mining')[0].id
    expect(removeMethod(list, id).map((m) => m.name)).toEqual(['My iron spot', 'Cannonballs'])
  })
  it('is cleaned of anything that does not belong', () => {
    const dirty = [...list, null, 'x', { id: 'bad id!', skill: 'Mining', name: 'a', xpPerHour: 5 }, { ...list[0] }, { id: 'zz', skill: 'Mining', name: 'No rate', xpPerHour: 0 }]
    expect(cleanSavedMethods(dirty)).toEqual(list)
    expect(cleanSavedMethods('nope')).toEqual([])
  })
})

describe('joining this browser and the account', () => {
  it('keeps each side\'s methods once, the one added last winning a name both have', () => {
    const a = [{ id: 'a1', skill: 'Mining', name: 'Spot', xpPerHour: 40_000, gpPerHour: null, addedAt: at(1) }, { id: 'a2', skill: 'Mining', name: 'Only here', xpPerHour: 10_000, gpPerHour: null, addedAt: at(2) }]
    const b = [{ id: 'b1', skill: 'Mining', name: 'spot', xpPerHour: 55_000, gpPerHour: 1, addedAt: at(3) }, { id: 'b2', skill: 'Fishing', name: 'Only there', xpPerHour: 20_000, gpPerHour: null, addedAt: at(4) }]
    const merged = mergeSavedMethods(a, b)
    expect(merged.map((m) => m.name).sort()).toEqual(['Only here', 'Only there', 'spot'])
    expect(merged.find((m) => m.name === 'spot').xpPerHour).toBe(55_000)
  })
})
