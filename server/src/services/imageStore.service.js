import { pool } from '../db.js'

// The site's own copies of the game's pictures (item icons, skill capes, boss and clue icons), so a visitor's browser never asks another site for
// one. The first time a picture is wanted it is fetched from where it lives, kept in the database for good, and served from here ever after.

const WIKI = 'https://oldschool.runescape.wiki/images/'
// Each kind of picture, and where its one copy is made from. Only these places are ever asked.
export const SOURCES = {
  // An inventory icon, by the wiki's file name: 'Dragon_bones.png'.
  wiki: (file) => `${WIKI}${encodeURI(file)}`,
  // The full drawing of a cape, at the width the site shows it.
  render: (file) => `${WIKI}thumb/${encodeURI(file)}/150px-${encodeURI(file)}`,
  // The same kind of drawing, larger, for the share pictures.
  art: (file) => `${WIKI}thumb/${encodeURI(file)}/300px-${encodeURI(file)}`,
  // The official hiscores' picture for a boss, clue scroll or minigame.
  game: (file) => `https://www.runescape.com/img/rsp777/${encodeURI(file)}`,
}

// A drawing at one of a few widths ('w128'), made by the wiki from the full one: a page asks for the width it is about to draw, doubled for sharp
// screens, so it never downloads more picture than it shows. Only these widths, so a stranger cannot ask for endless variants.
export const WIDTHS = [64, 96, 128, 192, 256]
const SIZED = /^w(\d{2,3})$/
function sourceUrl(kind, file) {
  const width = SIZED.exec(kind)?.[1]
  if (width) return WIDTHS.includes(Number(width)) ? `${WIKI}thumb/${encodeURI(file)}/${width}px-${encodeURI(file)}` : null
  return Object.hasOwn(SOURCES, kind) ? SOURCES[kind](file) : null
}

// Item names, as file names: letters, numbers and the few marks the game uses. Nothing that could point anywhere else.
const FILE = /^(?!\.)[\p{L}\p{N}_\-'().,+&!%]{1,110}\.png$/u
const PNG = 0x89504e47
const USER_AGENT = process.env.GE_USER_AGENT || 'TickGains (https://tickgains.com) - keeps its own copy of game pictures'
const TIMEOUT_MS = 6000
const MAX_BYTES = 300_000
// More than the site uses (some 4,500 items, each at a few widths), so a stranger asking for made-up files cannot fill the database.
const MAX_IMAGES = 40_000
// A picture that could not be had is not asked for again for a while.
const MISSING_MS = 3_600_000
const FAILED_MS = 60_000
const AT_ONCE = 6
const MAX_WAITING = 600
const MEMORY_BYTES = 6_000_000

const memory = new Map()
let held = 0
const missing = new Map()
const pending = new Map()
const queue = []
let busy = 0

function remember(key, bytes) {
  if (memory.has(key)) return
  memory.set(key, bytes)
  held += bytes.length
  for (const [oldest, old] of memory) {
    if (held <= MEMORY_BYTES) break
    memory.delete(oldest)
    held -= old.length
  }
}

/** At most a few pictures are fetched at a time, so a page full of new ones is polite to where they come from. */
function inTurn(work) {
  return new Promise((resolve) => {
    const run = async () => {
      busy++
      try {
        resolve(await work())
      } finally {
        busy--
        queue.shift()?.()
      }
    }
    if (busy < AT_ONCE) run()
    else if (queue.length < MAX_WAITING) queue.push(run)
    else resolve(null)
  })
}

function setAside(key, ms) {
  if (missing.size > 5000) missing.clear()
  missing.set(key, Date.now() + ms)
}

async function fetchImage(kind, file, key) {
  try {
    const res = await fetch(sourceUrl(kind, file), { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    const bytes = res.ok ? Buffer.from(await res.arrayBuffer()) : null
    if (bytes && bytes.length > 24 && bytes.length <= MAX_BYTES && bytes.readUInt32BE(0) === PNG) return bytes
    setAside(key, res.status >= 500 || res.status === 429 ? FAILED_MS : MISSING_MS)
  } catch {
    setAside(key, FAILED_MS)
  }
  return null
}

async function keep(key, bytes) {
  try {
    await pool.query(
      `INSERT INTO images (key, bytes) SELECT $1, $2 WHERE (SELECT count(*) FROM images) < $3 ON CONFLICT (key) DO NOTHING`,
      [key, bytes, MAX_IMAGES],
    )
  } catch {
    /* served this time anyway, and kept next time */
  }
}

async function load(kind, file, key) {
  try {
    const { rows } = await pool.query('SELECT bytes FROM images WHERE key = $1', [key])
    if (rows[0]) return rows[0].bytes
  } catch {
    /* the database is unavailable: fetch it instead */
  }
  if (missing.get(key) > Date.now()) return null
  const bytes = await inTurn(() => fetchImage(kind, file, key))
  if (bytes) await keep(key, bytes)
  return bytes
}

/** The PNG bytes of a picture, or null when there is no such kind, name or picture. */
export async function storedImage(kind, name) {
  const file = String(name || '').replace(/ /g, '_')
  if (!sourceUrl(kind, file) || !FILE.test(file)) return null
  const key = `${kind}/${file}`
  const hit = memory.get(key)
  if (hit) return hit
  if (!pending.has(key)) pending.set(key, load(kind, file, key).finally(() => pending.delete(key)))
  const bytes = await pending.get(key)
  if (bytes) remember(key, bytes)
  return bytes
}
