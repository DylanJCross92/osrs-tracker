import { describe, expect, it } from 'vitest'
import { INHERITED_ID, characterKey, charactersIn, cleanConfirmations, inheritOlderAnswers, prettyCharacter, viewFor, withView } from '@/utils/requirements'

describe('a character key', () => {
  it('treats case, spaces, underscores and hyphens alike, as RuneScape does', () => {
    expect(characterKey('Arena Test')).toBe('arena-test')
    expect(characterKey('arena_test')).toBe('arena-test')
    expect(characterKey(' KHINT ')).toBe('khint')
    expect(characterKey('')).toBe('')
    expect(characterKey('a name that is far too long')).toBe('')
    expect(characterKey('bad!name')).toBe('')
  })
  it('reads back as a name for showing', () => {
    expect(prettyCharacter('arena-test')).toBe('Arena Test')
  })
})

describe('one list of answers per character', () => {
  const older = { 'quest:rune-mysteries': 'have', 'quest:dragon-slayer-i': 'have' }

  it('keeps each character apart in the one saved map', () => {
    let store = withView({}, 'main', { 'quest:rune-mysteries': 'have' })
    store = withView(store, 'alt', { 'quest:cooks-assistant': 'have' })
    expect(viewFor(store, 'main')).toEqual({ 'quest:rune-mysteries': 'have' })
    expect(viewFor(store, 'alt')).toEqual({ 'quest:cooks-assistant': 'have' })
    expect(store['pc:main:quest:rune-mysteries']).toBe('have')
    expect(charactersIn(store)).toEqual(['main', 'alt'])
  })

  it('leaves the answers from before characters existed under their plain ids', () => {
    const store = withView(older, 'main', { 'quest:x': 'have' })
    expect(viewFor(store, '')).toEqual(older)
    expect(store['quest:rune-mysteries']).toBe('have')
  })

  it('keeps a cleared answer as unknown, so the clearing syncs to other devices', () => {
    const store = withView({ 'pc:main:quest:a': 'have', 'pc:main:quest:b': 'have' }, 'main', { 'quest:a': 'have' })
    expect(store['pc:main:quest:b']).toBe('unknown')
    expect(viewFor(store, 'main')['quest:b']).toBe('unknown')
  })

  it('hands the older answers to the first character, once', () => {
    const first = inheritOlderAnswers(older, 'main')
    expect(viewFor(first, 'main')).toEqual(older)
    expect(first[INHERITED_ID]).toBe('have')
    // A second character starts empty, and the first is not touched again.
    expect(inheritOlderAnswers(first, 'alt')).toBe(first)
    expect(viewFor(first, 'alt')).toEqual({})
    expect(inheritOlderAnswers(first, 'main')).toBe(first)
  })

  it('has nothing to hand over when there were no older answers', () => {
    expect(inheritOlderAnswers({}, 'main')).toEqual({})
    expect(inheritOlderAnswers({ 'quest:a': 'unknown' }, 'main')).toEqual({ 'quest:a': 'unknown' })
  })

  it('does not show the hand-over marker or other characters in the shared list', () => {
    const store = { ...inheritOlderAnswers(older, 'main'), 'pc:alt:quest:z': 'have' }
    expect(viewFor(store, '')).toEqual(older)
  })

  it('keeps every id valid for the account sync', () => {
    const store = withView({}, 'arena-test', { 'quest:desert-treasure-ii-the-fallen-empire:partial': 'have', 'diary:easy-karamja-diary': 'have' })
    expect(Object.keys(cleanConfirmations(store)).length).toBe(2)
    expect(Object.keys(cleanConfirmations({ ...store, [INHERITED_ID]: 'have' })).length).toBe(3)
  })
})
