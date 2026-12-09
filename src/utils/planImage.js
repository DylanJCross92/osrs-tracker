// A picture of a whole plan, to save and share: what it is for, how long it takes, and each skill's goal with the methods it uses. Drawn on a canvas in the
// browser, so nothing is uploaded. planOverview() is pure (and tested); drawPlanImage() does the painting. It uses the planner's own engine (planGoal), so the
// figures are the ones the planner shows, and it never names the player unless asked to.
import { formatDays, formatGp, formatHours, formatNum, levelAtXp, planGoal, planTotals } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { daysLabel } from '@/utils/farmingRuns'
import { methodIconSrc } from '@/data/methodIcons'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

export const PLAN_IMAGE_WIDTH = 1200
const PAD = 56
const MAX_ROWS = 6
const MAX_STEPS = 4
const C = { text: '#ece4d3', muted: '#a99a79', gold: '#f0c976', green: '#7cb869', border: '#40361f', panel: '#211c14' }

const STRATEGY = { 'auto-fast': 'Fastest strategy', 'auto-cheap': 'Cheapest strategy', 'auto-profit': 'Most profit strategy', 'auto-balanced': 'Balanced strategy', 'auto-afk': 'Least effort strategy' }

/**
 * Everything the picture says about a plan (a saved plan, or the planner's state): { title, subtitle, days, hours, xp, gp, rows, more }.
 * `rows` are the goals in training order: { skill, from, to, xp (still to gain), hours, done, steps, moreSteps }, where `steps` are the route's pieces as the planner
 * page lists them: { levels, name, icon, hours, xp }. `more` counts goals left off for room.
 * `live` ({ plans }) is what the page has worked out from the player's tracked XP, one result per goal: the picture then says what the page says (where the player
 * is now, what is left, the methods still to use). Without it the plan is worked out from the goals' own starting XP.
 */
export function planOverview(plan, { player = '', live = null, avatar = null } = {}) {
  const goals = plan.goals || []
  const plans = live?.plans?.length === goals.length ? live.plans : goals.map((g) => planGoal(resolveGoal(g, plan.globalStrategy, plan.gpValue)))
  const totals = planTotals(plans, plan.hoursPerDay)
  const rows = goals.map((g, i) => {
    const p = plans[i]
    const all = (p.segments || []).map((seg) => ({
      levels: `${seg.startLevel} → ${seg.endLevel}`,
      name: seg.method ? seg.method.name : 'No catalog method',
      icon: seg.method ? methodIconSrc(seg.method) : null,
      hours: seg.hours == null ? '-' : seg.calendar ? daysLabel(seg) : formatHours(seg.hours),
      xp: seg.xp,
    }))
    // The goal as it was set (its own start), and how much of it is done: the picture is about what is left, but says where it began.
    const goalXp = Math.max(0, g.targetXp - g.currentXp)
    const gained = Math.max(0, goalXp - p.remainingXp)
    return {
      skill: g.skill,
      start: levelAtXp(g.currentXp, true),
      from: levelAtXp(p.currentXp ?? g.currentXp, true),
      to: levelAtXp(g.targetXp, true),
      goalXp,
      gained,
      pct: goalXp > 0 ? Math.min(1, gained / goalXp) : 1,
      xp: p.remainingXp,
      hours: p.hours,
      done: p.remainingXp === 0,
      steps: all.slice(0, MAX_STEPS),
      moreSteps: Math.max(0, all.length - MAX_STEPS),
    }
  })
  const hpd = Number(plan.hoursPerDay) > 0 ? Number(plan.hoursPerDay) : null
  const goalXp = rows.reduce((n, r) => n + r.goalXp, 0)
  const gained = rows.reduce((n, r) => n + r.gained, 0)
  return {
    avatar,
    goalXp,
    gained,
    pct: goalXp > 0 ? Math.min(1, gained / goalXp) : 0,
    title: plan.name || 'Training plan',
    subtitle: [player, STRATEGY[plan.globalStrategy], hpd ? `${hpd} h/day` : ''].filter(Boolean).join('  ·  '),
    days: totals.days,
    hours: totals.totalHours,
    xp: totals.totalXp,
    gp: totals.netGp,
    hoursPerDay: hpd,
    rows: rows.slice(0, MAX_ROWS),
    more: Math.max(0, rows.length - MAX_ROWS),
  }
}

/** A safe file name, like "tickgains-my-plan-overview.png". */
export const planFileName = (title) => `tickgains-${String(title || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'}-overview.png`

function loadImage(src, cors = false) {
  return new Promise((resolve) => {
    const img = new Image()
    // A picture from another address must be asked for with CORS, or it would stop the canvas from being saved as a PNG.
    if (cors) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}...`).width > maxWidth) t = t.slice(0, -1)
  return `${t}...`
}

// The player's picture in a circle: their uploaded photo, or (as on the site) the pixel pattern made from their name.
// `avatar` is { url, art } where art is utils/avatar.js avatarFor(): { palette: { bg1, bg2, fg }, cells: [{ x, y, o }] } on a 7 by 7 grid.
function paintAvatar(ctx, photo, avatar, cx, cy, size) {
  const x = cx - size / 2
  const y = cy - size / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2)
  ctx.clip()
  if (photo) ctx.drawImage(photo, x, y, size, size)
  else if (avatar.art) {
    const g = ctx.createLinearGradient(x, y, x + size, y + size)
    g.addColorStop(0, avatar.art.palette.bg1)
    g.addColorStop(1, avatar.art.palette.bg2)
    ctx.fillStyle = g
    ctx.fillRect(x, y, size, size)
    const cell = size / 7
    ctx.fillStyle = avatar.art.palette.fg
    for (const c of avatar.art.cells) {
      ctx.globalAlpha = c.o ?? 1
      ctx.fillRect(x + c.x * cell, y + c.y * cell, cell + 0.5, cell + 0.5)
    }
    ctx.globalAlpha = 1
  }
  ctx.restore()
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2)
  ctx.stroke()
}

/** Paints the picture for a planOverview() and resolves to a PNG Blob. */
export async function drawPlanImage(overview) {
  const family = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Helvetica, Arial, sans-serif"
  try {
    await Promise.all(['500 24px', '700 24px', '800 24px'].map((f) => document.fonts.load(`${f} 'Plus Jakarta Sans'`)))
  } catch {
    /* the fallback font is fine */
  }
  const icons = await Promise.all(overview.rows.map((r) => loadImage(skillIconSrc(r.skill))))
  const avatar = overview.avatar || null
  const photo = avatar?.url ? await loadImage(avatar.url, true) : null
  const stepIcons = await Promise.all(overview.rows.map((r) => Promise.all(r.steps.map((st) => (st.icon ? loadImage(st.icon) : null)))))

  const W = PLAN_IMAGE_WIDTH
  const HEAD = 100
  const STEP = 36
  const GAP = 26
  const ROWS_TOP = 372
  const blockHeight = (r) => (r.steps.length ? HEAD + 26 : HEAD - 14) + r.steps.length * STEP + (r.moreSteps ? STEP : 0) + GAP
  const total = overview.rows.reduce((n, r) => n + blockHeight(r), 0)
  const H = ROWS_TOP + total + (overview.more ? 44 : 0) + 76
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

  // Header: the plan, who and how, and the site
  const left = avatar ? PAD + 92 : PAD
  if (avatar) paintAvatar(ctx, photo, avatar, PAD + 36, 82, 72)
  ctx.fillStyle = C.text
  ctx.font = `800 44px ${family}`
  ctx.fillText(fitText(ctx, overview.title, W - left - PAD - 260), left, 88)
  if (overview.subtitle) {
    ctx.fillStyle = C.muted
    ctx.font = `500 24px ${family}`
    ctx.fillText(fitText(ctx, overview.subtitle, W - left - PAD), left, 124)
  }
  ctx.textAlign = 'right'
  ctx.fillStyle = C.gold
  ctx.font = `800 30px ${family}`
  ctx.fillText('TickGains.com', W - PAD, 80)
  ctx.textAlign = 'left'
  ctx.fillStyle = C.border
  ctx.fillRect(PAD, 148, W - PAD * 2, 2)

  // The totals: time, XP and (when it can be worked out) gp
  const stats = [
    { label: 'XP LEFT', value: formatXp(overview.xp), sub: `${formatNum(overview.xp)} XP still to gain`, color: C.text },
    overview.days != null ? { label: 'TIME LEFT', value: formatDays(overview.days), sub: `${overview.hours ? formatHours(overview.hours) : ''} of training${overview.hoursPerDay ? ` at ${overview.hoursPerDay} h/day` : ''}`, color: C.gold } : null,
    overview.goalXp > 0 ? { label: 'THE GOAL', value: `${Math.floor(overview.pct * 100)}% done`, sub: `${formatXp(overview.gained)} of ${formatXp(overview.goalXp)} XP gained`, color: C.green } : null,
    overview.gp != null ? { label: 'NET GP LEFT', value: formatGp(overview.gp).replace(' gp', ''), sub: overview.gp >= 0 ? 'made along the way' : 'spent along the way', color: overview.gp >= 0 ? C.green : '#e08a78' } : null,
  ].filter(Boolean)
  const colW = (W - PAD * 2) / Math.max(stats.length, 1)
  stats.forEach((s, i) => {
    const x = PAD + i * colW
    ctx.fillStyle = C.muted
    ctx.font = `800 18px ${family}`
    ctx.fillText(s.label, x, 190)
    ctx.fillStyle = s.color
    ctx.font = `800 46px ${family}`
    ctx.fillText(fitText(ctx, s.value, colW - 20), x, 246)
    ctx.fillStyle = C.muted
    ctx.font = `500 20px ${family}`
    ctx.fillText(fitText(ctx, s.sub, colW - 20), x, 282)
  })

  // The goals
  ctx.fillStyle = C.muted
  ctx.font = `800 18px ${family}`
  ctx.fillText('GOALS', PAD, ROWS_TOP - 24)
  ctx.textAlign = 'right'
  ctx.fillText('TIME LEFT', W - PAD - 190, ROWS_TOP - 24)
  ctx.fillText('XP LEFT', W - PAD, ROWS_TOP - 24)
  ctx.textAlign = 'left'
  let top = ROWS_TOP
  overview.rows.forEach((r, i) => {
    ctx.fillStyle = C.border
    ctx.fillRect(PAD, top - 12, W - PAD * 2, 1)
    const icon = icons[i]
    if (icon) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(icon, PAD, top + 4, 40, 40)
      ctx.imageSmoothingEnabled = true
    }
    // What is left leads (where the player is now → the goal); where the goal began and how far it has got is the quieter line under it.
    ctx.fillStyle = C.text
    ctx.font = `800 30px ${family}`
    const label = r.done ? `${r.skill}  ${r.start} → ${r.to}  ✓` : r.from < r.to ? `${r.skill}  ${r.from} → ${r.to}` : `${r.skill}  ${r.to}`
    ctx.fillText(label, PAD + 56, top + 36)
    ctx.fillStyle = C.muted
    ctx.font = `500 19px ${family}`
    const began = r.done ? `Goal reached: ${formatXp(r.goalXp)} XP gained` : `Goal: level ${r.start} → ${r.to}  ·  ${formatXp(r.gained)} of ${formatXp(r.goalXp)} XP done (${Math.floor(r.pct * 100)}%)`
    ctx.fillText(began, PAD + 56, top + 62)
    // how far the whole goal has got
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    ctx.beginPath()
    ctx.roundRect(PAD + 56, top + 72, 360, 6, 3)
    ctx.fill()
    if (r.pct > 0) {
      ctx.fillStyle = C.green
      ctx.beginPath()
      ctx.roundRect(PAD + 56, top + 72, Math.max(6, 360 * r.pct), 6, 3)
      ctx.fill()
    }
    ctx.textAlign = 'right'
    ctx.fillStyle = C.gold
    ctx.font = `800 28px ${family}`
    ctx.fillText(r.done ? '-' : formatHours(r.hours), W - PAD - 190, top + 36)
    ctx.fillStyle = C.text
    ctx.fillText(r.done ? 'Done' : formatXp(r.xp), W - PAD, top + 36)
    ctx.textAlign = 'left'
    // The route, as the planner page lists it: the levels, the method, the time and the XP of each step
    r.steps.forEach((st, k) => {
      const y = top + HEAD + 26 + k * STEP
      ctx.fillStyle = C.muted
      ctx.font = `700 20px ${family}`
      ctx.fillText(st.levels, PAD + 56, y + 6)
      const sIcon = stepIcons[i][k]
      if (sIcon) ctx.drawImage(sIcon, PAD + 168, y - 14, 24, 24)
      ctx.fillStyle = C.text
      ctx.font = `600 21px ${family}`
      ctx.fillText(fitText(ctx, st.name, W - PAD * 2 - 168 - 32 - 330), PAD + 168 + (sIcon ? 34 : 0), y + 6)
      ctx.textAlign = 'right'
      ctx.fillStyle = C.muted
      ctx.font = `600 21px ${family}`
      ctx.fillText(st.hours, W - PAD - 190, y + 6)
      ctx.fillText(formatXp(st.xp), W - PAD, y + 6)
      ctx.textAlign = 'left'
    })
    if (r.moreSteps) {
      ctx.fillStyle = C.muted
      ctx.font = `500 20px ${family}`
      ctx.fillText(`and ${r.moreSteps} more ${r.moreSteps === 1 ? 'step' : 'steps'}`, PAD + 56, top + HEAD + 26 + r.steps.length * STEP + 6)
    }
    top += blockHeight(r)
  })
  if (overview.more) {
    ctx.fillStyle = C.muted
    ctx.font = `500 21px ${family}`
    ctx.fillText(`and ${overview.more} more ${overview.more === 1 ? 'goal' : 'goals'}`, PAD, top + 12)
  }

  // Footer
  ctx.fillStyle = C.border
  ctx.fillRect(PAD, H - 64, W - PAD * 2, 2)
  ctx.fillStyle = C.muted
  ctx.font = `500 20px ${family}`
  ctx.fillText('Worked out from the planner: rates are estimates', PAD, H - 26)
  ctx.textAlign = 'right'
  ctx.fillText('Make yours at TickGains.com/planner', W - PAD, H - 26)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture.'))), 'image/png'))
}
