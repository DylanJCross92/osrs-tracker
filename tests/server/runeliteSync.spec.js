import { describe, expect, it } from 'vitest'
import { MAX_HISTORY, addToHistory, cleanSync, historyEntry, keyFromHeader, newSyncKey, pendingRename, summarise } from '../../server/src/utils/runeliteSync.js'
import { DIARY_REGIONS } from '../../src/data/diaryIds.js'

const good = (over = {}) => ({
  v: 1,
  accountHash: '-4891234567890123456',
  name: 'Zezima',
  accountType: 1,
  questPoints: 120,
  quests: { "Cook's Assistant": 'finished', 'Dragon Slayer I': 'in_progress', 'Lost City': 'not_started' },
  diaries: { ardougne: [true, true, false, false] },
  ...over,
})

describe('RuneLite sync payload', () => {
  it('keeps quests, diaries, points and the account type', () => {
    const out = cleanSync(good())
    expect(out.name).toBe('Zezima')
    expect(out.data).toEqual({
      quests: { "Cook's Assistant": 'finished', 'Dragon Slayer I': 'in_progress', 'Lost City': 'not_started' },
      diaries: { ardougne: [true, true, false, false] },
      questPoints: 120,
      accountType: 'ironman',
    })
  })

  it('never keeps the game account hash itself, and gives the same key each time', () => {
    const out = cleanSync(good())
    expect(JSON.stringify(out)).not.toContain('4891234567890123456')
    expect(out.accountKey).toBe(cleanSync(good({ name: 'New Name' })).accountKey)
    expect(out.accountKey).not.toBe(cleanSync(good({ accountHash: '5' })).accountKey)
  })

  it('turns the non-breaking space in game names into a space', () => {
    expect(cleanSync(good({ name: 'Iron Man' })).name).toBe('Iron Man')
  })

  it('accepts every diary region the site knows', () => {
    const diaries = Object.fromEntries(DIARY_REGIONS.map((r) => [r.slug, [true, false, false, false]]))
    expect(Object.keys(cleanSync(good({ diaries })).data.diaries).sort()).toEqual(DIARY_REGIONS.map((r) => r.slug).sort())
  })

  it('drops what it does not recognise', () => {
    const out = cleanSync(good({ quests: { 'Lost City': 'finished', 'Demon Slayer': 'cheating' }, diaries: { narnia: [true, true, true, true], falador: [true] }, questPoints: -3, accountType: 99, bank: 'all of it' }))
    expect(out.data).toEqual({ quests: { 'Lost City': 'finished' }, diaries: {}, questPoints: null, accountType: null })
  })

  it.each([
    ['nothing', null],
    ['another version', good({ v: 2 })],
    ['no character', good({ accountHash: '-1' })],
    ['a bad name', good({ name: '<script>' })],
    ['no quests', good({ quests: {} })],
  ])('refuses %s', (_, body) => {
    expect(() => cleanSync(body)).toThrow()
  })
})

describe('sync keys', () => {
  it('reads a key it made from the Authorization header', () => {
    const key = newSyncKey()
    expect(keyFromHeader(`Bearer ${key}`)).toBe(key)
  })
  it.each(['', 'Bearer', 'Bearer nope', 'Basic tg_aaaa', 'tg_' + 'a'.repeat(32)])('ignores %j', (header) => {
    expect(keyFromHeader(header)).toBe('')
  })
})

describe('summarise', () => {
  it('does not count the parts of Recipe for Disaster as quests of their own', () => {
    const at = new Date()
    const s = summarise({ id: 1, display_name: 'A', changed_at: at, synced_at: at, data: { quests: { 'Recipe for Disaster': 'finished', 'Recipe for Disaster - Evil Dave': 'finished', 'Lost City': 'not_started' } } })
    expect(s).toMatchObject({ questsDone: 1, questsTotal: 2 })
  })

  it('counts finished quests and diary tiers', () => {
    const at = new Date('2026-12-16T10:00:00Z')
    const s = summarise({ id: 3, display_name: 'Zezima', changed_at: at, synced_at: at, data: { quests: { a: 'finished', b: 'finished', c: 'in_progress' }, diaries: { ardougne: [true, true, false, false], varrock: [true, false, false, false] }, questPoints: 9, accountType: 'regular' } })
    expect(s).toMatchObject({ id: 3, name: 'Zezima', questsDone: 2, diariesDone: 3, questPoints: 9, changedAt: '2026-12-16T10:00:00.000Z' })
  })
})

describe('sync history', () => {
  const at = '2026-12-16T12:00:00.000Z'
  const data = (over = {}) => ({ quests: { 'Lost City': 'not_started', 'Waterfall Quest': 'in_progress', 'Rune Mysteries': 'finished' }, diaries: { ardougne: [true, false, false, false] }, questPoints: 1, ...over })
  const prev = { name: 'Zezima', data: data() }

  it('starts with what the character already had', () => {
    expect(historyEntry(null, 'Zezima', data(), at)).toEqual({ at, first: { quests: 1, diaries: 1, questPoints: 1 } })
  })

  it('names the quests finished and started, the diary tiers and the quest points', () => {
    const next = data({ quests: { 'Lost City': 'in_progress', 'Waterfall Quest': 'finished', 'Rune Mysteries': 'finished' }, diaries: { ardougne: [true, true, false, false] }, questPoints: 2 })
    expect(historyEntry(prev, 'Zezima', next, at)).toEqual({ at, finished: ['Waterfall Quest'], started: ['Lost City'], diaries: ['Ardougne Medium'], questPoints: [1, 2] })
  })

  it('notes a name change', () => {
    expect(historyEntry(prev, 'Zez', data(), at)).toEqual({ at, renamed: ['Zezima', 'Zez'] })
  })

  it('says so when a sync brought nothing new', () => {
    expect(historyEntry(prev, 'Zezima', data(), at)).toEqual({ at, same: 1 })
  })

  it('does not credit the player with a quest the game has only just added', () => {
    expect(historyEntry(prev, 'Zezima', data({ quests: { ...data().quests, 'Brand New Quest': 'finished' } }), at)).toEqual({ at, same: 1 })
  })

  it('folds repeated quiet logins into one line', () => {
    const first = { at: 'a', first: {} }
    let h = addToHistory([first], { at: 'b', same: 1 })
    h = addToHistory(h, { at: 'c', same: 1 })
    expect(h).toEqual([{ at: 'c', same: 2 }, first])
  })

  it('keeps a limited number of lines', () => {
    let h = []
    for (let i = 0; i < MAX_HISTORY + 10; i++) h = addToHistory(h, { at: String(i), finished: ['x'] })
    expect(h).toHaveLength(MAX_HISTORY)
    expect(h[0].at).toBe(String(MAX_HISTORY + 9))
  })

  it('gives each kind of data the time it last changed', () => {
    const t = (h) => new Date(`2026-12-16T${h}:00:00Z`)
    const history = [{ at: t(15).toISOString(), same: 1 }, { at: t(14).toISOString(), diaries: ['Ardougne Easy'] }, { at: t(13).toISOString(), finished: ['Lost City'], questPoints: [1, 4] }]
    const s = summarise({ id: 1, display_name: 'A', data: data(), history, first_synced_at: t(10), changed_at: t(14), synced_at: t(15) })
    expect(s.updated).toEqual({ quests: t(13).toISOString(), diaries: t(14).toISOString(), questPoints: t(13).toISOString() })
  })
})

describe('a name change seen in the sync history', () => {
  const now = new Date('2026-12-30T12:00:00Z').getTime()
  const day = 86_400_000

  it('finds the newest name change that is still recent', () => {
    const history = [{ at: new Date(now - day).toISOString(), same: 3 }, { at: new Date(now - 2 * day).toISOString(), renamed: ['Old Name', 'New Name'] }, { at: new Date(now - 9 * day).toISOString(), renamed: ['Older', 'Old Name'] }]
    expect(pendingRename(history, now)).toEqual(['Old Name', 'New Name'])
  })

  it('lets go of a change older than a month, and of one that only changed capital letters', () => {
    expect(pendingRename([{ at: new Date(now - 40 * day).toISOString(), renamed: ['A', 'B'] }], now)).toBeNull()
    expect(pendingRename([{ at: new Date(now - day).toISOString(), renamed: ['zezima', 'Zezima'] }], now)).toBeNull()
  })

  it('is null for a history with no change in it', () => {
    expect(pendingRename([], now)).toBeNull()
    expect(pendingRename(undefined, now)).toBeNull()
  })
})
