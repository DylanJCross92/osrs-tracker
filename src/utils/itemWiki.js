// Where an item goal's page is on the OSRS Wiki.
import { ITEM_WIKI } from '@/data/itemWiki.generated'

export function itemWikiUrl(item) {
  const page = ITEM_WIKI[item.id]?.page || item.name.replace(/ \((uncharged|full)\)/, '')
  return `https://oldschool.runescape.wiki/w/${encodeURIComponent(page.replace(/ /g, '_'))}`
}

/** The item goal's own page: its odds, your pace and what using it takes. */
export const itemGoalTo = (item) => ({ name: 'plannerItem', params: { item: item.id } })
