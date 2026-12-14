// The words and figures an item page states about its own price, so a search engine or an AI tool has something exact and dated to quote.
// The same text is written into the page the server sends and shown on the page itself, so what is read and what is seen never differ.

const num = (v) => Number(v).toLocaleString('en-US')
const gp = (v) => `${num(v)} gp`
const signedPct = (v) => `${v > 0 ? '+' : ''}${v}%`

/** '14 December 2026 at 10:32 UTC', or '' for no time. */
export function priceTime(iso) {
  const d = iso ? new Date(iso) : null
  if (!d || Number.isNaN(d.getTime())) return ''
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return `${day} at ${d.toISOString().slice(11, 16)} UTC`
}

/** The item's figures as [label, value] rows; a figure there is nothing for is left out. */
export function itemFigures(item) {
  const rows = [
    ['Current price', item.price == null ? null : gp(item.price)],
    ['Instant buy', item.high == null ? null : gp(item.high)],
    ['Instant sell', item.low == null ? null : gp(item.low)],
    ['Flip margin after tax', item.flip ? `${item.flip.margin > 0 ? '+' : ''}${gp(item.flip.margin)} (${signedPct(item.flip.roi)})` : null],
    ['Buy limit', item.limit ? `${num(item.limit)} every 4 hours` : null],
    ['Trade volume (24h)', item.volume ? num(item.volume) : null],
    ['High Level Alchemy', item.highAlch ? gp(item.highAlch) : null],
    ['Change since yesterday', item.change1 == null ? null : signedPct(item.change1)],
    ['Change over 7 days', item.change7 == null ? null : signedPct(item.change7)],
    ['Change over 30 days', item.change30 == null ? null : signedPct(item.change30)],
    ['Item type', item.members ? 'Members' : 'Free to play'],
  ]
  return rows.filter(([, v]) => v != null)
}

/** Common questions about an item, answered from its figures: [{ q, a }]. */
export function itemFaq(item) {
  const { name } = item
  const faq = []
  const when = priceTime(item.updatedAt)
  if (item.price != null) {
    const both = item.high != null && item.low != null ? ` Buying it right away costs about ${gp(item.high)} and selling it right away gets about ${gp(item.low)}.` : ''
    faq.push({ q: `How much is ${name} worth in OSRS?`, a: `${when ? `As of ${when}, ${name}` : name} is worth about ${gp(item.price)} on the Grand Exchange.${both}` })
  }
  if (item.limit) faq.push({ q: `What is the Grand Exchange buy limit for ${name}?`, a: `You can buy up to ${num(item.limit)} of ${name} every 4 hours.` })
  if (item.flip) {
    const { margin, roi } = item.flip
    const most = item.limit ? ` Filling the whole buy limit would make about ${gp(margin * item.limit)} every 4 hours.` : ''
    faq.push({
      q: `Can you make money flipping ${name}?`,
      a: margin > 0
        ? `At these prices, buying at about ${gp(item.low)} and selling at about ${gp(item.high)} leaves about ${gp(margin)} each after the 2% Grand Exchange tax (${roi}%).${most} Offers may not fill, so profit is not guaranteed.`
        : `Not at these prices: buying at about ${gp(item.low)} and selling at about ${gp(item.high)} leaves no profit after the 2% Grand Exchange tax.`,
    })
  }
  if (item.highAlch) {
    const profit = item.alchProfit == null ? '' : ` Buying it at ${gp(item.high)} and using a nature rune ${item.alchProfit > 0 ? `makes about ${gp(item.alchProfit)}` : item.alchProfit < 0 ? `loses about ${gp(-item.alchProfit)}` : 'breaks even'} each.`
    faq.push({ q: `What is the high alch value of ${name}?`, a: `High Level Alchemy turns ${name} into ${gp(item.highAlch)}.${profit}` })
  }
  return faq
}

const stem = (name) => String(name).toLowerCase().replace(/\s*\([^)]*\)/g, '').trim()

/**
 * Items a visitor to one might want next, by name: other doses or versions of it first, then those of the same kind ('... whip'), then of the same
 * make ('Dragon ...'), the most traded first. [name]
 */
export function similarItems(items, item, limit = 8) {
  const mine = stem(item.name)
  const words = mine.split(/\s+/)
  const first = words[0]
  const last = words[words.length - 1]
  const scored = []
  for (const other of items || []) {
    if (other.slug === item.slug) continue
    const theirs = stem(other.name)
    const w = theirs.split(/\s+/)
    let score = theirs === mine ? 8 : 0
    if (words.length > 1 || w.length > 1) {
      if (w[w.length - 1] === last) score += 2
      if (w[0] === first) score += 1
    }
    if (score) scored.push({ name: other.name, score, volume: other.volume || 0 })
  }
  return scored.sort((a, b) => b.score - a.score || b.volume - a.volume || a.name.localeCompare(b.name)).slice(0, limit).map((s) => s.name)
}
