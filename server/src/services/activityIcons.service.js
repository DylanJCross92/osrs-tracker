// The official hiscores' own pictures for bosses, clue scrolls and minigames, fetched for the Wrapped share pictures and kept in memory. A picture
// that cannot be had is simply left out, so a slow or missing one never stops a card being drawn.

const TIMEOUT_MS = 2500
const RETRY_MS = 600_000
const MAX_BYTES = 100_000
const cache = new Map()

export const activityIconUrl = (name) => `https://www.runescape.com/img/rsp777/game_icon_${String(name).toLowerCase().replace(/[^a-z0-9]/g, '')}.png`

/** { uri, wide, tall } (a PNG data URI and its sides as shares of the longer one), or null. */
export async function activityIcon(name) {
  const hit = cache.get(name)
  if (hit && (hit.icon || Date.now() - hit.at < RETRY_MS)) return hit.icon
  let icon = null
  try {
    const res = await fetch(activityIconUrl(name), { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const bytes = res.ok ? Buffer.from(await res.arrayBuffer()) : null
    // A PNG starts with its signature, and its width and height sit at fixed places right after.
    if (bytes && bytes.length > 24 && bytes.length <= MAX_BYTES && bytes.readUInt32BE(0) === 0x89504e47) {
      const width = bytes.readUInt32BE(16)
      const height = bytes.readUInt32BE(20)
      const side = Math.max(width, height)
      if (side) icon = { uri: `data:image/png;base64,${bytes.toString('base64')}`, wide: width / side, tall: height / side }
    }
  } catch {
    icon = null
  }
  cache.set(name, { icon, at: Date.now() })
  return icon
}
