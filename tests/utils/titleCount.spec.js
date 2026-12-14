import { afterEach, describe, expect, it } from 'vitest'
import { plainTitle, setPageTitle, setTitleCount, tabTitle } from '@/utils/titleCount'
import { setPageMeta } from '@/utils/pageMeta'

describe('the notification count in the tab title', () => {
  afterEach(() => setTitleCount(0))

  it('goes in front of the title and leaves with the notifications', () => {
    setPageTitle('Your dashboard | TickGains')
    setTitleCount(3)
    expect(tabTitle()).toBe('(3) Your dashboard | TickGains')
    setTitleCount(1)
    expect(tabTitle()).toBe('(1) Your dashboard | TickGains')
    setTitleCount(0)
    expect(document.title).toBe('Your dashboard | TickGains')
  })

  it('stays when the page changes, and is not kept as part of a page\'s name', () => {
    setTitleCount(120)
    setPageMeta({ title: 'OSRS XP Table', description: 'XP for every level.', path: '/osrs-xp-table' })
    expect(tabTitle()).toMatch(/^\(99\+\) OSRS XP Table/)
    expect(plainTitle()).toMatch(/^OSRS XP Table/)
  })

  it('is left out of what scripts such as Analytics read', () => {
    setPageTitle('Dropje89 | OSRS Player Profile')
    setTitleCount(1)
    expect(document.title).toBe('Dropje89 | OSRS Player Profile')
    expect(tabTitle()).toBe('(1) Dropje89 | OSRS Player Profile')
  })
})
