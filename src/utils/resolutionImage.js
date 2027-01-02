// The picture of a set of resolutions, to save and post. Drawn on a canvas in the browser, so nothing is uploaded. It paints a cardModel() (see
// resolutions.js), which holds every word on it, so what the picture says is what the page says. The layout never overflows: long names are cut
// with "...", and the height grows with the number of resolutions.
import { capeImage } from '@/utils/capeImage'
import { skillIconSrc } from '@/utils/osrsSkills'
import { itemArt, itemImage } from '@/utils/geFormat'

export const RESOLUTION_IMAGE_WIDTH = 1200
const PAD = 60
const TOP = 396 // where the goals start
const COLS = 4
const COL_W = (RESOLUTION_IMAGE_WIDTH - PAD * 2) / COLS
const ICON_BOX = 176 // the app-icon tile
const BUBBLE_H = 250 // the tile and the goal under it
const BUBBLE_H_CHANCE = 292 // with a pill for the chance of an item under it too
const BUBBLE_GAP = 14
const FLOAT = 36 // every other column floats a little lower
const TOGETHER_H = 104
const C = { text: '#ece4d3', muted: '#a99a79', gold: '#f0c976', cream: '#fff1c4', green: '#7cb869', amber: '#e0a04a', border: '#40361f', panel: '#1d1912' }
const FAMILY = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif"
const TITLE_W = 520

// --- the little pieces: fireworks, sparkles and stars ----------------------------------------------------------------------

function burst(ctx, cx, cy, r, color, rays, turn) {
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(2, r / 22)
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + turn
    const c = Math.cos(a)
    const s = Math.sin(a)
    ctx.beginPath()
    ctx.moveTo(cx + c * r * 0.34, cy + s * r * 0.34)
    ctx.lineTo(cx + c * r * 0.82, cy + s * r * 0.82)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx + c * r * 0.95, cy + s * r * 0.95, Math.max(1.8, r / 26), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, Math.max(3, r / 14), 0, Math.PI * 2)
  ctx.fill()
}

// A four-point sparkle
function sparkle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx, cy, cx + r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy + r)
  ctx.quadraticCurveTo(cx, cy, cx - r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy - r)
  ctx.fill()
}

function star(ctx, cx, cy, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rad = i % 2 ? r * 0.45 : r
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
  }
  ctx.closePath()
  ctx.fill()
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// The sky: a warm glow behind the year, fireworks in the corner, and a few sparkles. All of it is in space the words do not use.
function sky(ctx, W, H) {
  const glow = ctx.createRadialGradient(240, 170, 10, 240, 170, 520)
  glow.addColorStop(0, 'rgba(240, 201, 118, 0.16)')
  glow.addColorStop(1, 'rgba(240, 201, 118, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.globalAlpha = 0.8
  burst(ctx, 1052, 190, 82, C.gold, 16, 0)
  ctx.globalAlpha = 0.65
  burst(ctx, 930, 128, 38, C.cream, 12, 0.2)
  burst(ctx, 1136, 108, 26, C.amber, 10, 0.1)
  ctx.globalAlpha = 0.8
  ;[[900, 250, 3], [1150, 270, 2.8], [990, 96, 2.4], [880, 190, 2.2], [1100, 300, 2.4]].forEach(([x, y, r]) => {
    ctx.fillStyle = C.gold
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.globalAlpha = 0.7
  sparkle(ctx, 640, 62, 9, C.cream)
  sparkle(ctx, 800, 40, 6, C.gold)
  sparkle(ctx, 60 + 372, 36, 7, C.gold)
  sparkle(ctx, 770, 330, 8, C.gold)
  ctx.restore()
}

/** A safe file name: "tickgains-2027-resolutions.png". */
export const resolutionFileName = (title) => `tickgains-${String(title || 'resolutions').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resolutions'}.png`

const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image()
    // A picture from another address (the capes, in development) must be asked for with CORS, or it would stop the canvas from being saved as a PNG.
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}...`).width > maxWidth) t = t.slice(0, -1)
  return `${t}...`
}

const iconSrc = (row) => (row.skill ? skillIconSrc(row.skill) : row.cape ? capeImage(row.cape) : row.item ? itemImage(row.item.icon, row.item.name) : null)
const toneColor = (tone) => (tone === 'short' ? C.amber : C.green)

/** The height the picture will have for a model, so a preview can reserve the room. */
const bubbleRows = (model) => Math.ceil(model.rows.length / COLS)
// No hours or dates on the picture: only an item goal has a small pill, with its chance.
const bubbleH = (model) => (model.rows.some((r) => r.item) ? BUBBLE_H_CHANCE : BUBBLE_H)
export const resolutionImageHeight = (model) => TOP + bubbleRows(model) * (bubbleH(model) + BUBBLE_GAP) + (model.rows.length > 1 ? FLOAT : 0) + (model.together ? TOGETHER_H + 30 : 10) + 84

/** Paints the picture for a cardModel() and resolves to a PNG Blob. */
export async function drawResolutionImage(model) {
  try {
    await Promise.all(['500 24px', '700 24px', '800 24px'].map((f) => document.fonts.load(`${f} 'Plus Jakarta Sans'`)))
  } catch {
    /* the fallback font is fine */
  }
  // An item is drawn 120 pixels wide, far more than its small inventory icon: use the wiki's large drawing, and the icon only when there is none.
  const big = new Set()
  const icons = await Promise.all(
    model.rows.map(async (r, i) => {
      if (r.item) {
        const art = await loadImage(itemArt(r.item.icon, r.item.name, 120))
        if (art) {
          big.add(i)
          return art
        }
      }
      return iconSrc(r) ? loadImage(iconSrc(r)) : null
    }),
  )
  const W = RESOLUTION_IMAGE_WIDTH
  const H = resolutionImageHeight(model)
  const scale = 2
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#241f15')
  g.addColorStop(1, '#0e0c09')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  sky(ctx, W, H)

  // The big gold year, with who it belongs to beside it
  ctx.fillStyle = C.gold
  ctx.font = `800 22px ${FAMILY}`
  ctx.fillText('NEW YEAR, NEW GOALS', PAD, 84)
  ctx.textAlign = 'right'
  ctx.font = `800 28px ${FAMILY}`
  ctx.fillText('TickGains.com', W - PAD, 84)
  ctx.textAlign = 'left'
  ctx.font = `800 156px ${FAMILY}`
  const yearText = String(model.year || '')
  const yearW = ctx.measureText(yearText).width
  const yg = ctx.createLinearGradient(PAD, 0, PAD + yearW, 0)
  yg.addColorStop(0, '#d9a63f')
  yg.addColorStop(0.5, C.cream)
  yg.addColorStop(1, C.gold)
  ctx.fillStyle = yg
  ctx.fillText(yearText, PAD - 4, 232)
  const tx = PAD + yearW + 28
  ctx.fillStyle = C.muted
  ctx.font = `700 34px ${FAMILY}`
  ctx.fillText(fitText(ctx, model.owner || 'My', TITLE_W), tx, 168)
  ctx.fillStyle = C.text
  ctx.font = `800 46px ${FAMILY}`
  ctx.fillText('OSRS resolutions', tx, 220)

  // What it all comes to, in a pill, and the pace
  ctx.font = `800 30px ${FAMILY}`
  const line = fitText(ctx, model.pictureHeadline, W - PAD * 2 - 56)
  const pillW = ctx.measureText(line).width + 56
  ctx.fillStyle = 'rgba(240, 201, 118, 0.12)'
  roundRect(ctx, PAD, 262, pillW, 56, 28)
  ctx.fill()
  ctx.strokeStyle = 'rgba(240, 201, 118, 0.5)'
  ctx.lineWidth = 2
  roundRect(ctx, PAD, 262, pillW, 56, 28)
  ctx.stroke()
  ctx.fillStyle = C.gold
  ctx.fillText(line, PAD + 28, 301)
  ctx.fillStyle = C.muted
  ctx.font = `600 22px ${FAMILY}`
  ctx.fillText(`Playing about ${model.pace}`, PAD + 4, 352)

  // Each resolution is an app icon: a big picture tile with the goal and when it lands in small words under it. Four across, every other one a little lower.
  const bubbleX = (i) => PAD + (i % COLS) * COL_W + COL_W / 2
  const bubbleY = (i) => TOP + Math.floor(i / COLS) * (bubbleH(model) + BUBBLE_GAP) + (i % 2 === 1 ? FLOAT : 0)
  const ACCENTS = ['#f0c976', '#7cb869', '#6fb7d9', '#e8806a', '#b58ae0']
  model.rows.forEach((r, i) => {
    const cx = bubbleX(i)
    const y = bubbleY(i)
    const x = cx - ICON_BOX / 2
    const mid = y + ICON_BOX / 2
    const tone = toneColor(r.tone)
    const accent = ACCENTS[i % ACCENTS.length]
    // the tile: a glossy rounded square in its own colour, tipped a little this way or that, glowing softly
    ctx.save()
    ctx.translate(cx, mid)
    ctx.rotate(((i % 2 ? 3 : -3) * Math.PI) / 180)
    ctx.translate(-cx, -mid)
    ctx.shadowColor = `${accent}55`
    ctx.shadowBlur = 34
    ctx.shadowOffsetY = 12
    const tile = ctx.createLinearGradient(x, y, x + ICON_BOX, y + ICON_BOX)
    tile.addColorStop(0, `${accent}55`)
    tile.addColorStop(1, '#17130c')
    ctx.fillStyle = tile
    roundRect(ctx, x, y, ICON_BOX, ICON_BOX, 44)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    // the shine across the top
    ctx.save()
    roundRect(ctx, x, y, ICON_BOX, ICON_BOX, 44)
    ctx.clip()
    const shine = ctx.createLinearGradient(0, y, 0, y + ICON_BOX * 0.55)
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.2)')
    shine.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = shine
    ctx.fillRect(x, y, ICON_BOX, ICON_BOX * 0.55)
    ctx.restore()
    const icon = icons[i]
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 6
    if (icon) {
      ctx.imageSmoothingEnabled = big.has(i)
      // The large drawing keeps its shape inside the box; the small icon is a square.
      const fit = Math.min(120 / icon.width, 120 / icon.height)
      const w = big.has(i) ? icon.width * fit : 120
      const h = big.has(i) ? icon.height * fit : 120
      ctx.drawImage(icon, cx - w / 2, mid - h / 2, w, h)
      ctx.imageSmoothingEnabled = true
    } else {
      star(ctx, cx, mid, 40, C.gold)
    }
    ctx.restore()
    sparkle(ctx, x + ICON_BOX - 2 + (i % 3) * 4, y + 6 - (i % 2) * 8, 9 + (i % 3) * 2, accent)
    // The goal, and a little pill with the hours it takes (never a date: those are only estimates)
    ctx.textAlign = 'center'
    ctx.fillStyle = C.text
    ctx.font = `800 23px ${FAMILY}`
    ctx.fillText(fitText(ctx, r.heading, COL_W - 8), cx, y + ICON_BOX + 40)
    if (r.item) {
      ctx.font = `800 18px ${FAMILY}`
      const when = fitText(ctx, r.tag, COL_W - 48)
      const pw = ctx.measureText(when).width + 28
      ctx.fillStyle = r.tone === 'short' ? 'rgba(224, 160, 74, 0.18)' : 'rgba(124, 184, 105, 0.16)'
      roundRect(ctx, cx - pw / 2, y + ICON_BOX + 54, pw, 32, 16)
      ctx.fill()
      ctx.fillStyle = tone
      ctx.fillText(when, cx, y + ICON_BOX + 77)
    }
    ctx.textAlign = 'left'
  })

  // The finish line: all of them together (a skill two of them share is counted once)
  if (model.together) {
    const y = TOP + bubbleRows(model) * (bubbleH(model) + BUBBLE_GAP) + (model.rows.length > 1 ? FLOAT : 0) + 4
    const cy = y + TOGETHER_H / 2
    const gold = ctx.createLinearGradient(PAD, y, W - PAD, y)
    gold.addColorStop(0, 'rgba(240, 201, 118, 0.18)')
    gold.addColorStop(1, 'rgba(240, 201, 118, 0.06)')
    ctx.fillStyle = gold
    roundRect(ctx, PAD, y, W - PAD * 2, TOGETHER_H, TOGETHER_H / 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(240, 201, 118, 0.6)'
    ctx.lineWidth = 2
    roundRect(ctx, PAD, y, W - PAD * 2, TOGETHER_H, TOGETHER_H / 2)
    ctx.stroke()
    star(ctx, PAD + 56, cy, 28, C.gold)
    ctx.fillStyle = C.gold
    ctx.font = `800 18px ${FAMILY}`
    ctx.fillText('ALL TOGETHER', PAD + 110, cy - 14)
    ctx.fillStyle = C.text
    ctx.font = `800 36px ${FAMILY}`
    ctx.fillStyle = toneColor(model.together.tone)
    ctx.fillText(fitText(ctx, model.together.tag, W - PAD * 2 - 160), PAD + 110, cy + 26)
  }

  // Foot
  ctx.fillStyle = C.border
  ctx.fillRect(PAD, H - 64, W - PAD * 2, 2)
  ctx.fillStyle = C.muted
  ctx.font = `500 20px ${FAMILY}`
  ctx.fillText('Worked out from real stats. Work out yours free.', PAD, H - 26)
  ctx.textAlign = 'right'
  ctx.fillText('TickGains.com/resolutions', W - PAD, H - 26)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture.'))), 'image/png'))
}
