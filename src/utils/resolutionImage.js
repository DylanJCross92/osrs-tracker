// The picture of a set of resolutions, to save and post. Drawn on a canvas in the browser, so nothing is uploaded. It paints a cardModel() (see
// resolutions.js), which holds every word on it, so what the picture says is what the page says. The layout never overflows: long names are cut
// with "...", and the height grows with the number of resolutions.
import { capeImage } from '@/utils/capeImage'
import { skillIconSrc } from '@/utils/osrsSkills'

export const RESOLUTION_IMAGE_WIDTH = 1200
const PAD = 60
const TOP = 372 // where the months start
const CARD_H = 100
const CARD_GAP = 12
const LANE_X = 560 // the year lane inside a card: 1 January to 31 December
const LANE_W = 560
const TOGETHER_H = 138
const C = { text: '#ece4d3', muted: '#a99a79', gold: '#f0c976', cream: '#fff1c4', green: '#7cb869', amber: '#e0a04a', border: '#40361f', panel: '#1d1912' }
const FAMILY = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif"
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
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

const iconSrc = (row) => (row.skill ? skillIconSrc(row.skill) : row.cape ? capeImage(row.cape) : null)
const toneColor = (tone) => (tone === 'short' ? C.amber : C.green)

/** The height the picture will have for a model, so a preview can reserve the room. */
export const resolutionImageHeight = (model) => TOP + 34 + model.rows.length * (CARD_H + CARD_GAP) + (model.together ? TOGETHER_H + 24 : 16) + 84

// The year lane: faint month lines, the bar from the start of training to the finish, and a star where it lands
// (a bar that runs past the year fades off the edge with an arrow instead).
function lane(ctx, x, y, w, bar, tone) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'
  roundRect(ctx, x, y, w, 14, 7)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'
  for (let m = 1; m < 12; m++) ctx.fillRect(Math.round(x + (w * m) / 12), y + 2, 1, 10)
  if (!bar) {
    ctx.fillStyle = 'rgba(124, 184, 105, 0.45)'
    roundRect(ctx, x, y, w, 14, 7)
    ctx.fill()
    star(ctx, x + w / 2, y + 7, 13, C.green)
    return
  }
  const bx = x + bar.left * w
  const bw = Math.max(12, bar.width * w)
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0)
  if (bar.over) {
    g.addColorStop(0, '#b98a2e')
    g.addColorStop(0.7, C.amber)
    g.addColorStop(1, 'rgba(224, 160, 74, 0.25)')
  } else {
    g.addColorStop(0, tone === 'fits' || tone === 'done' ? '#4f8a3f' : '#b98a2e')
    g.addColorStop(1, tone === 'fits' || tone === 'done' ? C.green : C.gold)
  }
  ctx.fillStyle = g
  roundRect(ctx, bx, y, bw, 14, 7)
  ctx.fill()
  if (bar.mark != null) {
    // the date to hit it by: a small flag on a pole
    const fx = Math.round(x + bar.mark * w)
    ctx.fillStyle = C.text
    ctx.fillRect(fx - 1, y - 8, 2, 30)
    ctx.beginPath()
    ctx.moveTo(fx + 1, y - 8)
    ctx.lineTo(fx + 14, y - 3)
    ctx.lineTo(fx + 1, y + 2)
    ctx.closePath()
    ctx.fill()
  }
  if (bar.over) {
    ctx.fillStyle = C.amber
    ctx.beginPath()
    ctx.moveTo(x + w + 4, y + 7)
    ctx.lineTo(x + w - 9, y - 2)
    ctx.lineTo(x + w - 9, y + 16)
    ctx.closePath()
    ctx.fill()
  } else {
    ctx.save()
    ctx.shadowColor = toneColor(tone)
    ctx.shadowBlur = 16
    star(ctx, bx + bw, y + 7, 14, tone === 'short' ? C.amber : C.cream)
    ctx.restore()
  }
}

/** Paints the picture for a cardModel() and resolves to a PNG Blob. */
export async function drawResolutionImage(model) {
  try {
    await Promise.all(['500 24px', '700 24px', '800 24px'].map((f) => document.fonts.load(`${f} 'Plus Jakarta Sans'`)))
  } catch {
    /* the fallback font is fine */
  }
  const icons = await Promise.all(model.rows.map((r) => (iconSrc(r) ? loadImage(iconSrc(r)) : null)))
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
  const line = fitText(ctx, model.headline, W - PAD * 2 - 56)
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

  // The year: twelve months across the top of the lanes
  ctx.fillStyle = C.muted
  ctx.font = `800 15px ${FAMILY}`
  ctx.textAlign = 'center'
  MONTHS.forEach((m, k) => ctx.fillText(m, LANE_X + ((LANE_W - 28) * (k + 0.5)) / 12, TOP + 8))
  ctx.textAlign = 'left'

  // A card for each resolution: its picture, what it takes, and where it lands in the year
  const cardsTop = TOP + 24
  model.rows.forEach((r, i) => {
    const y = cardsTop + i * (CARD_H + CARD_GAP)
    ctx.fillStyle = C.panel
    roundRect(ctx, PAD, y, W - PAD * 2, CARD_H, 18)
    ctx.fill()
    ctx.strokeStyle = C.border
    ctx.lineWidth = 1.5
    roundRect(ctx, PAD, y, W - PAD * 2, CARD_H, 18)
    ctx.stroke()
    // The picture sits in a gold ring
    ctx.fillStyle = 'rgba(240, 201, 118, 0.1)'
    ctx.strokeStyle = 'rgba(240, 201, 118, 0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(PAD + 50, y + CARD_H / 2, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    const icon = icons[i]
    if (icon) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(icon, PAD + 30, y + CARD_H / 2 - 20, 40, 40)
      ctx.imageSmoothingEnabled = true
    } else {
      star(ctx, PAD + 50, y + CARD_H / 2, 15, C.gold)
    }
    ctx.fillStyle = C.text
    ctx.font = `800 31px ${FAMILY}`
    ctx.fillText(fitText(ctx, r.title, LANE_X - PAD - 120), PAD + 100, y + 46)
    ctx.fillStyle = C.muted
    ctx.font = `600 22px ${FAMILY}`
    ctx.fillText(r.hours === 'Done' ? 'Nothing left to train' : `${r.hours} of training`, PAD + 100, y + 76)
    ctx.textAlign = 'right'
    ctx.fillStyle = toneColor(r.tone)
    ctx.font = `800 26px ${FAMILY}`
    ctx.fillText(fitText(ctx, r.when, W - PAD - 28 - LANE_X), W - PAD - 28, y + 42)
    ctx.textAlign = 'left'
    lane(ctx, LANE_X, y + 58, LANE_W - 28, r.bar, r.tone)
  })

  // The finish line: all of them together (a skill two of them share is counted once)
  let bottom = cardsTop + model.rows.length * (CARD_H + CARD_GAP)
  if (model.together) {
    const y = bottom + 8
    const gold = ctx.createLinearGradient(PAD, y, W - PAD, y)
    gold.addColorStop(0, 'rgba(240, 201, 118, 0.16)')
    gold.addColorStop(1, 'rgba(240, 201, 118, 0.06)')
    ctx.fillStyle = gold
    roundRect(ctx, PAD, y, W - PAD * 2, TOGETHER_H, 22)
    ctx.fill()
    ctx.strokeStyle = 'rgba(240, 201, 118, 0.6)'
    ctx.lineWidth = 2
    roundRect(ctx, PAD, y, W - PAD * 2, TOGETHER_H, 22)
    ctx.stroke()
    star(ctx, PAD + 50, y + 52, 26, C.gold)
    ctx.fillStyle = C.gold
    ctx.font = `800 17px ${FAMILY}`
    ctx.fillText('ALL TOGETHER', PAD + 100, y + 40)
    ctx.fillStyle = C.text
    ctx.font = `800 36px ${FAMILY}`
    ctx.fillText(`${model.together.hours} of training`, PAD + 100, y + 84)
    ctx.textAlign = 'right'
    ctx.fillStyle = toneColor(model.together.tone)
    ctx.font = `800 34px ${FAMILY}`
    ctx.fillText(model.together.when, W - PAD - 28, y + 46)
    ctx.textAlign = 'left'
    lane(ctx, LANE_X, y + 82, LANE_W - 28, model.together.bar, model.together.tone)
    bottom = y + TOGETHER_H + 16
  } else {
    bottom += 16
  }

  // Foot
  ctx.fillStyle = C.border
  ctx.fillRect(PAD, H - 64, W - PAD * 2, 2)
  ctx.fillStyle = C.muted
  ctx.font = `500 20px ${FAMILY}`
  ctx.fillText('Hours are estimates from the planner. Work out yours free.', PAD, H - 26)
  ctx.textAlign = 'right'
  ctx.fillText('TickGains.com/resolutions', W - PAD, H - 26)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture.'))), 'image/png'))
}
