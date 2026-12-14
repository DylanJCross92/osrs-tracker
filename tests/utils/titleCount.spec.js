import { afterEach, describe, expect, it } from 'vitest'
import { plainTitle, setPageTitle, setTitleCount } from '@/utils/titleCount'
import { setPageMeta } from '@/utils/pageMeta'

describe('the notification count in the tab title', () => {
  afterEach(() => setTitleCount(0))

  it('goes in front of the title and leaves with the notifications', () => {
    setPageTitle('Your dashboard | TickGains')
    setTitleCount(3)
    expect(document.title).toBe('(3) Your dashboard | TickGains')
    setTitleCount(1)
    expect(document.title).toBe('(1) Your dashboard | TickGains')
    setTitleCount(0)
    expect(document.title).toBe('Your dashboard | TickGains')
  })

  it('stays when the page changes, and is not kept as part of a page\'s name', () => {
    setTitleCount(120)
    setPageMeta({ title: 'OSRS XP Table', description: 'XP for every level.', path: '/osrs-xp-table' })
    expect(document.title).toMatch(/^\(99\+\) OSRS XP Table/)
    expect(plainTitle()).toMatch(/^OSRS XP Table/)
  })
})
