import { describe, expect, it } from 'vitest'
import { SOURCE_LABELS } from '../../server/src/utils/shareStats.js'
import { SOURCE_NAMES, landingOrigin, originPlace } from '@/utils/visitOrigin'
import { describeEvent } from '@/utils/describeEvent'

describe('where a visit came from', () => {
  it('names the sources as the server does', () => {
    expect(SOURCE_NAMES).toEqual(SOURCE_LABELS)
  })

  it('gives the site, with the name of the source when the address does not say it', () => {
    expect(originPlace('Reddit', 'old.reddit.com')).toBe('old.reddit.com')
    expect(originPlace('X / Twitter', 't.co')).toBe('X / Twitter (t.co)')
    expect(originPlace('Facebook')).toBe('Facebook')
    expect(originPlace('Other sites', 'forum.example.com')).toBe('forum.example.com')
    expect(originPlace('Other sites', '', 'newsletter')).toBe('a link tagged newsletter')
    expect(originPlace('Direct or app')).toBe('')
    expect(originPlace('')).toBe('')
  })

  it('is said on the first page of a visit only', () => {
    expect(landingOrigin({ landing: true, source: 'other', referrer: 'forum.example.com' })).toBe('Came from forum.example.com')
    expect(landingOrigin({ landing: true, source: 'direct' })).toBe('Came directly')
    expect(landingOrigin({ source: 'reddit' })).toBe('')
    expect(describeEvent('spa_page_view', { page_path: '/planner', landing: true, source: 'google', referrer: 'google.com' }).origin).toBe('Came from google.com')
  })
})
