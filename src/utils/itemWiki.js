// Where an item goal's page is on the OSRS Wiki.
import { ITEM_WIKI } from '@/data/itemWiki.generated'

export function itemWikiUrl(item) {
  const page = ITEM_WIKI[item.id]?.page || item.name.replace(/ \((uncharged|full)\)/, '')
  return `https://oldschool.runescape.wiki/w/${encodeURIComponent(page.replace(/ /g, '_'))}`
}

/** The item's own goal on "My plan", where its odds and price are. */
export const itemGoalTo = (item) => ({ name: 'planner', hash: `#item-${item.id}` })
