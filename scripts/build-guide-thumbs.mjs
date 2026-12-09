// Cuts the small world picture for the guides page out of the full world map (so that page does not load the whole
// 1 MB+ map). The windows are in src/data/guides/cards.js. Needs `cwebp` and `dwebp` (brew install webp).
//   node scripts/build-guide-thumbs.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CARD_SHAPE, CARD_WINDOWS, THUMB_WIDTH } from '../src/data/guides/cards.js'

// The map picture covers x 1100..3950 and y 2550..4050 (data/guides/baseMap.js), at PX pixels a tile.
const MAP = { minX: 1100, maxY: 4050, width: 2850, height: 1500 }
const src = 'public/maps/osrs-world.webp'
const out = 'public/maps/cards'
mkdirSync(out, { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'thumbs-'))
const png = join(tmp, 'world.png')
execFileSync('dwebp', [src, '-o', png])
const header = execFileSync('file', [png]).toString()
const PX = Number(/(\d+) x \d+/.exec(header)[1]) / MAP.width

for (const [slug, win] of Object.entries(CARD_WINDOWS)) {
  const w = win.w
  const h = w * CARD_SHAPE
  const x = Math.max(0, Math.min(MAP.width - w, win.cx - w / 2 - MAP.minX))
  const y = Math.max(0, Math.min(MAP.height - h, MAP.maxY - win.cy - h / 2))
  const file = join(out, `${slug}.webp`)
  execFileSync('cwebp', ['-q', '62', '-m', '6', '-crop', ...[x * PX, y * PX, w * PX, h * PX].map(Math.round).map(String), '-resize', String(THUMB_WIDTH), '0', png, '-o', file], { stdio: 'ignore' })
  console.log(slug.padEnd(12), `${Math.round(statSync(file).size / 1024)} KB`)
}
rmSync(tmp, { recursive: true, force: true })
