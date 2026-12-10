// Price alerts on Grand Exchange items: "tell me when it goes above / below N". The list is kept in the browser and, when signed in, with the
// account (see utils/accountData.js and server/src/utils/userData.js, which has the same limits); the server checks it after every price refresh
// (server/src/services/priceAlerts.service.js) and puts a notice in the inbox. Pure helpers here so the rules are easy to test.
export const MAX_ALERTS = 50
export const MAX_PER_ITEM = 4
const MAX_PRICE = 2_147_483_647

/** The price the item page shows (the middle of the buy and sell prices), which is what alerts are checked against. */
export const referencePrice = (item) => (item && item.price > 0 ? item.price : null)

/** Whether the item's price has reached the alert's line. */
export const reached = (alert, price) => price != null && (alert.dir === 'above' ? price >= alert.price : price <= alert.price)

/** The alert to save for what was typed, or { error }. `price` is the item's current price, to refuse a line it has already crossed. */
export function checkNewAlert({ dir, price, current, existing = [], slug }) {
  if (dir !== 'above' && dir !== 'below') return { error: 'Choose above or below.' }
  const n = Number(price)
  if (price == null || price === '' || !Number.isInteger(n) || n < 1) return { error: 'Enter a price in gp.' }
  if (n > MAX_PRICE) return { error: 'That price is too high.' }
  if (existing.length >= MAX_ALERTS) return { error: `You can keep up to ${MAX_ALERTS} price alerts. Remove one first.` }
  if (existing.filter((a) => a.slug === slug).length >= MAX_PER_ITEM) return { error: `Up to ${MAX_PER_ITEM} alerts for one item. Remove one first.` }
  if (existing.some((a) => a.slug === slug && a.dir === dir && a.price === n)) return { error: 'You already have that alert.' }
  if (current != null && reached({ dir, price: n }, current)) {
    return { error: dir === 'above' ? `It is already at ${current.toLocaleString('en-US')} gp, so choose a higher price.` : `It is already at ${current.toLocaleString('en-US')} gp, so choose a lower price.` }
  }
  return { alert: { dir, price: n } }
}
