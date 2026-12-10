import { pool } from '../db.js'
import { midPrice } from '../utils/ge.js'
import { addNotification } from './inbox.service.js'

// Price alerts: an account sets "tell me when this item goes above / below N" (kept with the rest of its browser data, see utils/userData.js,
// so it follows the person between devices). After every price refresh each alert is compared with the item's current price, the middle of
// the buy and sell prices, which is the price the item page shows. A reached alert is one notice in the inbox (and an email when the account
// asked for those), once: the notice is keyed by the alert, so it does not repeat while the price stays past the line. Setting a new alert
// starts it again.

/** True when `price` has reached the alert's line. */
export const alertReached = (alert, price) => price != null && (alert.dir === 'above' ? price >= alert.price : price <= alert.price)

const gp = (n) => Number(n).toLocaleString('en-US')

/** The notice for a reached alert: { text, link }. */
export function alertNotice(alert, name, price) {
  return {
    text: `${name} is ${alert.dir === 'above' ? 'up to' : 'down to'} ${gp(price)} gp (your alert: ${alert.dir} ${gp(alert.price)})`,
    link: `/items/${alert.slug}`,
  }
}

/** Checks every saved alert against today's prices. Returns { checked, reached }. Run after each price refresh. */
export async function checkPriceAlerts() {
  const { rows: accounts } = await pool.query(
    `SELECT id, data->'geAlerts'->'value' AS alerts FROM users WHERE jsonb_typeof(data->'geAlerts'->'value') = 'array' AND jsonb_array_length(data->'geAlerts'->'value') > 0`,
  )
  if (!accounts.length) return { checked: 0, reached: 0 }
  const slugs = [...new Set(accounts.flatMap((a) => a.alerts.map((x) => x.slug)))]
  const { rows: items } = await pool.query(
    `SELECT i.slug, i.name, p.high, p.low FROM ge_items i JOIN ge_prices p ON p.item_id = i.item_id WHERE i.slug = ANY($1::text[])`,
    [slugs],
  )
  const bySlug = new Map(items.map((i) => [i.slug, { name: i.name, price: midPrice(i.high, i.low) }]))
  let checked = 0
  let reached = 0
  for (const account of accounts) {
    for (const alert of account.alerts) {
      const item = bySlug.get(alert.slug)
      if (!item) continue
      checked++
      if (!alertReached(alert, item.price)) continue
      const added = await addNotification(account.id, { type: 'price_alert', ...alertNotice(alert, item.name, item.price), dedupeKey: `price-${alert.id}`, subject: null })
      if (added) reached++
    }
  }
  return { checked, reached }
}
