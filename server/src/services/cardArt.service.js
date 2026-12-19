import { storedImage } from './imageStore.service.js'

// The wiki's large drawings of items and capes for the share pictures, from the site's own copies. One that cannot be had is left out, so it
// never stops a card.

const RETRY_MS = 600_000
const cache = new Map()

/** { uri, ratio } (a PNG data URI and its width over its height), or null. `file` is the wiki's file name. */
export async function cardArt(file) {
  const hit = cache.get(file)
  if (hit && (hit.art || Date.now() - hit.at < RETRY_MS)) return hit.art
  let art = null
  try {
    const bytes = await storedImage('art', file)
    // A PNG starts with its signature, and its width and height sit at fixed places right after.
    if (bytes && bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47) {
      const width = bytes.readUInt32BE(16)
      const height = bytes.readUInt32BE(20)
      if (width && height) art = { uri: `data:image/png;base64,${bytes.toString('base64')}`, ratio: width / height }
    }
  } catch {
    art = null
  }
  cache.set(file, { art, at: Date.now() })
  return art
}
