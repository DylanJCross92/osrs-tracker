import { describe, expect, it } from 'vitest'
import { originOf } from '../../server/src/utils/playerOrigin.js'

describe('how a newly tracked player came to the site', () => {
  it('is direct when nothing sent them', () => {
    expect(originOf({ source: 'direct' })).toMatchObject({ kind: 'direct' })
  })
  it('is organic from a search engine or an AI assistant', () => {
    expect(originOf({ source: 'google' })).toEqual({ kind: 'organic', detail: 'Found us through Google' })
    expect(originOf({ source: 'chatgpt' }).kind).toBe('organic')
  })
  it('is referred from any other site, and from a shared link whatever site it was opened from', () => {
    expect(originOf({ source: 'reddit' })).toEqual({ kind: 'referred', detail: 'Sent by Reddit' })
    expect(originOf({ source: 'other' }).kind).toBe('referred')
    expect(originOf({ source: 'google', linkKind: 'wrapped' })).toEqual({ kind: 'referred', detail: 'Opened a shared link' })
  })
  it('is nothing when the visit was not recorded', () => {
    expect(originOf({})).toBeNull()
    expect(originOf()).toBeNull()
  })
})
