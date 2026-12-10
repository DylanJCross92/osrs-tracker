import { Resvg } from '@resvg/resvg-js'

// The wiki's little cape pictures, fetched for the share pictures and kept in memory. One that cannot be had is left out, so it never stops a card.

const TIMEOUT_MS = 2500
const RETRY_MS = 600_000
const MAX_BYTES = 20_000
const MAX_SIDE = 40
const SCALE = 6
const cache = new Map()
const draw = (svg) => new Resvg(svg, { font: { loadSystemFonts: false } }).render()

// Enlarged square by square, so it stays crisp instead of going soft.
function enlarge(bytes, width, height) {
  const px = draw(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}"><image width="${width}" height="${height}" xlink:href="data:image/png;base64,${bytes.toString('base64')}"/></svg>`).pixels
  let rects = ''
  for (let i = 0; i < width * height; i++) {
    const a = px[i * 4 + 3]
    if (a) rects += `<rect x="${i % width}" y="${Math.floor(i / width)}" width="1.02" height="1.02" fill="rgb(${px[i * 4]},${px[i * 4 + 1]},${px[i * 4 + 2]})" fill-opacity="${(a / 255).toFixed(3)}"/>`
  }
  return draw(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * SCALE}" height="${height * SCALE}" shape-rendering="crispEdges">${rects}</svg>`).asPng()
}

/** { uri, ratio } (a PNG data URI and its width over its height), or null. */
export async function capeIcon(url) {
  const hit = cache.get(url)
  if (hit && (hit.icon || Date.now() - hit.at < RETRY_MS)) return hit.icon
  let icon = null
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    const bytes = res.ok ? Buffer.from(await res.arrayBuffer()) : null
    // A PNG starts with its signature, and its width and height sit at fixed places right after.
    if (bytes && bytes.length > 24 && bytes.length <= MAX_BYTES && bytes.readUInt32BE(0) === 0x89504e47) {
      const width = bytes.readUInt32BE(16)
      const height = bytes.readUInt32BE(20)
      if (width && height && width <= MAX_SIDE && height <= MAX_SIDE) icon = { uri: `data:image/png;base64,${enlarge(bytes, width, height).toString('base64')}`, ratio: width / height }
    }
  } catch {
    icon = null
  }
  cache.set(url, { icon, at: Date.now() })
  return icon
}
