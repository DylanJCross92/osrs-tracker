// How Grand Exchange numbers read on the Items pages.
import { gameImage } from '@/utils/gameImage'

/** 3,727 or 12.3M: whole coins up to 10M, then a short form. */
export function gpText(value) {
  if (value == null || !Number.isFinite(Number(value))) return '-'
  const v = Math.round(Number(value))
  const a = Math.abs(v)
  if (a >= 1e9) return `${+(v / 1e9).toFixed(2)}B`
  if (a >= 1e7) return `${+(v / 1e6).toFixed(1)}M`
  return v.toLocaleString('en-US')
}

/** A short form for chart axes: 3.7k, 12M. */
export function gpAxis(value) {
  const v = Number(value)
  const a = Math.abs(v)
  if (a >= 1e9) return `${+(v / 1e9).toFixed(1)}B`
  if (a >= 1e6) return `${+(v / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`
  if (a >= 1e4) return `${Math.round(v / 1e3)}k`
  if (a >= 1e3) return `${+(v / 1e3).toFixed(1)}k`
  return String(Math.round(v))
}

export const pctText = (p) => (p == null ? '-' : `${p > 0 ? '+' : ''}${p}%`)
export const signedGp = (v) => (v == null ? '-' : `${v > 0 ? '+' : ''}${gpText(v)}`)
export const changeClass = (p) => (p > 0 ? 'planner-gain' : p < 0 ? 'planner-cost' : '')

/** The index rows from the server as objects. */
export function rowsFromIndex(list) {
  return (list || []).map(([id, name, slug, members, high, low, volume, limit, change1, change7, change30, margin, icon]) => ({
    id, name, slug, icon: icon || '', members: members === 1, high, low, price: high != null && low != null ? Math.round((high + low) / 2) : high ?? low, volume, limit, change1, change7, change30, margin,
  }))
}

/** The wiki's picture of an item from its icon file name (or its name when that is not known). */
export const itemImage = (icon, name) => gameImage('wiki', icon || `${name}.png`)

/** The widths the site keeps of every drawing (server/services/imageStore.service.js WIDTHS). */
const ART_WIDTHS = [64, 96, 128, 192, 256]
/** The smallest kept width that is sharp on a screen with twice the pixels, for a picture drawn `size` CSS pixels across. */
export const artWidth = (size) => ART_WIDTHS.find((w) => w >= size * 2) || ART_WIDTHS[ART_WIDTHS.length - 1]

/**
 * The wiki's large drawing of an item ('Scythe_of_vitur_detail.png'), made at about the size it is shown (twice it, for sharp screens), so a picture
 * is never blurry and never bigger than needed. The small inventory icon is only ~36 pixels and goes blurry when enlarged; it is used only by
 * ItemPicture, when an item has no drawing.
 */
export const itemArt = (icon, name, size = 28) => gameImage(`w${artWidth(size)}`, (icon || `${name}.png`).replace(/\.png$/i, '_detail.png'))
