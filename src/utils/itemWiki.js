// Where an item goal's page is on the OSRS Wiki.
import { ITEM_WIKI } from '@/data/itemWiki.generated'

/** The wiki's page and opening text for an item goal. The solo version of a boss is the same item, so it shares the first goal's. */
export const itemWikiInfo = (item) => ITEM_WIKI[item.id] || (item.variantOf ? ITEM_WIKI[item.variantOf] : undefined)

export function itemWikiUrl(item) {
  const page = itemWikiInfo(item)?.page || item.name.replace(/ \((uncharged|full)\)/, '')
  return `https://oldschool.runescape.wiki/w/${encodeURIComponent(page.replace(/ /g, '_'))}`
}

/** The item goal's own page: its odds, your pace and what using it takes. */
export const itemGoalTo = (item) => ({ name: 'plannerItem', params: { item: item.id } })
