import { describe, expect, it } from 'vitest'
import { answersFrom, characterFor, historyLines, syncedAgo, unapplied } from '@/utils/runeliteSync'

describe('answersFrom', () => {
  it('ticks finished quests and leaves the rest as not done', () => {
    expect(answersFrom({ quests: { "Cook's Assistant": 'finished', 'Lost City': 'in_progress', 'Monkey Madness II': 'not_started' } })).toEqual({
      "quest:cook's-assistant": 'have',
      'quest:lost-city': 'missing',
      'quest:monkey-madness-ii': 'missing',
    })
  })

  it('leaves out the parts of Recipe for Disaster', () => {
    expect(Object.keys(answersFrom({ quests: { 'Recipe for Disaster - Evil Dave': 'finished', 'Recipe for Disaster': 'in_progress' } }))).toEqual(['quest:recipe-for-disaster'])
  })

  it('turns diary tiers into the ids the tracker uses', () => {
    expect(answersFrom({ diaries: { 'kourend-kebos': [true, true, false, false] } })).toEqual({
      'diary:easy-kourend-kebos-diary': 'have',
      'diary:medium-kourend-kebos-diary': 'have',
      'diary:hard-kourend-kebos-diary': 'missing',
      'diary:elite-kourend-kebos-diary': 'missing',
    })
  })
})

describe('unapplied', () => {
  const c = (name, changedAt) => ({ name, changedAt })
  it('returns a character once per change, oldest first', () => {
    const list = [c('Iron Man', '2026-12-16T12:00:00.000Z'), c('Zezima', '2026-12-16T10:00:00.000Z')]
    expect(unapplied(list, {}).map((x) => x.key)).toEqual(['zezima', 'iron-man'])
    expect(unapplied(list, { zezima: '2026-12-16T10:00:00.000Z' }).map((x) => x.key)).toEqual(['iron-man'])
    expect(unapplied(list, { zezima: '2026-12-16T09:00:00.000Z', 'iron-man': '2026-12-16T12:00:00.000Z' }).map((x) => x.key)).toEqual(['zezima'])
  })
})

describe('sync history in words', () => {
  it('describes a first sync', () => {
    expect(historyLines({ first: { quests: 6, diaries: 0, questPoints: 6 } })).toEqual([{ kind: 'first', label: 'First sync', text: '6 finished quests, 0 diary tiers, 6 quest points' }])
  })

  it('gives each kind of progress its own line', () => {
    expect(historyLines({ finished: ['Lost City'], diaries: ['Varrock Easy', 'Falador Easy'], questPoints: [6, 9] })).toEqual([
      { kind: 'finished', label: 'Quest finished', text: 'Lost City' },
      { kind: 'diary', label: '2 diaries finished', text: 'Varrock Easy, Falador Easy' },
      { kind: 'points', label: 'Quest points', text: '6 → 9' },
    ])
  })

  it('describes a timer and a stats update', () => {
    expect(historyLines({ timer: 'Herb patch' })).toEqual([{ kind: 'timer', label: 'Timer started', text: 'Herb patch' }])
    expect(historyLines({ xp: 48210 })).toEqual([{ kind: 'stats', label: 'Stats updated', text: '+48,210 XP, fetched when you logged out' }])
    expect(historyLines({ xp: 0 })[0].text).toBe('Fetched when you logged out')
  })

  it('counts quiet check-ins', () => {
    expect(historyLines({ same: 3 })[0].text).toBe('Checked in 3 times, everything was already up to date')
  })

  it('says how long ago a sync was', () => {
    const now = Date.parse('2026-12-16T18:00:00Z')
    expect(syncedAgo('2026-12-16T17:59:40Z', now)).toBe('Just now')
    expect(syncedAgo('2026-12-16T17:49:00Z', now)).toBe('11 min ago')
    expect(syncedAgo('2026-12-16T15:00:00Z', now)).toBe('3 hours ago')
    expect(syncedAgo('2026-12-14T15:00:00Z', now)).toBe('2 days ago')
  })
})

describe('matching a profile to its synced character', () => {
  const characters = [{ id: 1, name: 'Iron Zez' }, { id: 2, name: 'Dylanz297' }]

  it('ignores capitals, and treats spaces, underscores and hyphens as the same', () => {
    expect(characterFor(characters, 'dylanz297').id).toBe(2)
    expect(characterFor(characters, 'iron_zez').id).toBe(1)
    expect(characterFor(characters, 'IRON-ZEZ').id).toBe(1)
  })

  it('finds nothing for a player that has never synced', () => {
    expect(characterFor(characters, 'kiillerz297')).toBeNull()
    expect(characterFor(undefined, 'kiillerz297')).toBeNull()
  })
})
