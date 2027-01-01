// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import { ITEM_GOALS, itemGoalById } from '@/data/itemGoals'
import { ITEM_WIKI } from '@/data/itemWiki.generated'
import { itemGoalTo, itemWikiInfo, itemWikiUrl } from '@/utils/itemWiki'

const mouse = (el, type) => el.dispatchEvent(Object.assign(new Event(type), { pointerType: 'mouse' }))

describe('item wiki links and descriptions', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('has a wiki page and a short description for every item goal', () => {
    for (const item of ITEM_GOALS) {
      expect(itemGoalTo(item)).toEqual({ name: 'plannerItem', params: { item: item.id } })
      expect(itemWikiInfo(item)?.text, `${item.id}: run node scripts/build-item-wiki.mjs`).toBeTruthy()
      expect(itemWikiInfo(item).text.length).toBeLessThan(400)
      expect(itemWikiUrl(item)).toMatch(/^https:\/\/oldschool\.runescape\.wiki\/w\/[^ ]+$/)
    }
  })

  it('links to the wiki from its arrow only, and shows the description with a link on hover', async () => {
    const item = itemGoalById('twisted-bow')
    const w = mount(ItemWiki, { props: { item }, slots: { default: '<button>Twisted bow</button>' }, attachTo: document.body })
    expect(w.findAll('a')).toHaveLength(1)
    const link = w.find('a')
    expect(link.attributes()).toMatchObject({ href: 'https://oldschool.runescape.wiki/w/Twisted_bow', target: '_blank', rel: 'noopener' })
    expect(w.text()).toBe('Twisted bow')
    mouse(w.find('.iw').element, 'pointerenter')
    await vi.advanceTimersByTimeAsync(300)
    const card = () => document.querySelector('.iw-card')
    expect(card().textContent).toContain(ITEM_WIKI['twisted-bow'].text)
    expect(card().querySelector('a').getAttribute('href')).toBe('https://oldschool.runescape.wiki/w/Twisted_bow')
    // Moving into the card keeps it; leaving closes it.
    mouse(w.find('.iw').element, 'pointerleave')
    mouse(card(), 'pointerenter')
    await vi.advanceTimersByTimeAsync(500)
    expect(card()).not.toBeNull()
    mouse(card(), 'pointerleave')
    await vi.advanceTimersByTimeAsync(300)
    expect(card()).toBeNull()
    w.unmount()
  })
})
