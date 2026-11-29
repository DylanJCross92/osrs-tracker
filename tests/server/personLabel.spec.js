import { describe, expect, it } from 'vitest'
import { personLabel, visitorName } from '../../server/src/utils/personLabel.js'

describe('personLabel', () => {
  it('uses the claimed player first and keeps the email as the small line', () => {
    expect(personLabel({ players: ['og kyluhn'], email: 'louie@example.com' })).toEqual({ label: 'og kyluhn', sub: 'louie@example.com' })
  })

  it('lists further players before the email', () => {
    expect(personLabel({ players: ['Main', 'Alt', 'Alt 2'], email: 'a@b.com' })).toEqual({ label: 'Main', sub: 'also Alt, Alt 2 · a@b.com' })
  })

  it('falls back to the email, with nothing underneath', () => {
    expect(personLabel({ players: [], email: 'a@b.com' })).toEqual({ label: 'a@b.com', sub: '' })
    expect(personLabel({ email: 'a@b.com' })).toEqual({ label: 'a@b.com', sub: '' })
  })

  it('falls back to the visitor id for someone not signed in', () => {
    expect(personLabel({ visitorId: '29a74d0123456789' })).toEqual({ label: 'Visitor 29a74d', sub: '' })
    expect(visitorName('3e6279abcdef')).toBe('Visitor 3e6279')
  })

  it('prefers the player over the email and the email over the visitor id', () => {
    expect(personLabel({ players: ['P'], email: 'e@x.com', visitorId: 'abcdef12' }).label).toBe('P')
    expect(personLabel({ email: 'e@x.com', visitorId: 'abcdef12' }).label).toBe('e@x.com')
  })

  it('ignores blank player names and still names an account with nothing else', () => {
    expect(personLabel({ players: ['', '  ', null], email: 'e@x.com' }).label).toBe('e@x.com')
    expect(personLabel({ accountId: 7 }).label).toBe('Account 7')
    expect(personLabel({})).toEqual({ label: '', sub: '' })
  })

  it('takes players as a list only', () => {
    expect(personLabel({ players: 'one, two', email: 'e@x.com' }).label).toBe('e@x.com')
  })
})
