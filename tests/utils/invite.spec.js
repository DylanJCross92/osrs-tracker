// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { forgetInvite, inviteText, inviteUrl, readInvite, rememberInvite } from '@/utils/invite'

const DAY = 86_400_000

describe('invite links', () => {
  beforeEach(() => localStorage.clear())

  it('builds the link from the name, and points a Hardcore Worlds character at its world', () => {
    expect(inviteUrl('Dylanz297')).toBe(`${window.location.origin}/invite/Dylanz297`)
    expect(inviteUrl('Zezima', 'hardcore')).toBe(`${window.location.origin}/invite/Zezima?world=hardcore`)
    expect(inviteUrl('a b')).toContain('/invite/a%20b')
    expect(inviteText()).toMatch(/TickGains/)
  })

  it('remembers who sent this browser, and the first link wins', () => {
    expect(readInvite()).toBeNull()
    expect(rememberInvite('Dylanz297')).toBe(true)
    expect(rememberInvite('Someone')).toBe(false)
    expect(readInvite()).toEqual({ from: 'Dylanz297', source: 'invite' })
  })

  it('keeps whether it was a challenge link', () => {
    rememberInvite('Mira', 'challenge')
    expect(readInvite()).toEqual({ from: 'Mira', source: 'challenge' })
  })

  it('forgets after 30 days, and a newer link can then be remembered', () => {
    const t0 = 1_700_000_000_000
    rememberInvite('Old', 'invite', t0)
    expect(readInvite(t0 + 29 * DAY)).not.toBeNull()
    expect(readInvite(t0 + 31 * DAY)).toBeNull()
    expect(rememberInvite('New', 'invite', t0 + 31 * DAY)).toBe(true)
    expect(readInvite(t0 + 31 * DAY).from).toBe('New')
  })

  it('ignores names that are not valid player names and broken storage', () => {
    expect(rememberInvite('')).toBe(false)
    expect(rememberInvite('this name is far too long')).toBe(false)
    expect(rememberInvite('<script>')).toBe(false)
    localStorage.setItem('tickgains:invite', '{nope')
    expect(readInvite()).toBeNull()
    localStorage.setItem('tickgains:invite', JSON.stringify({ from: 'Mira', source: 'weird', at: Date.now() }))
    expect(readInvite().source).toBe('invite')
  })

  it('forgetInvite clears it', () => {
    rememberInvite('Mira')
    forgetInvite()
    expect(readInvite()).toBeNull()
  })
})
