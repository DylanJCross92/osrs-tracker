import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { drawInThread, threadEnabled } from './pngThread.js'
import { AsyncLocalStorage } from 'node:async_hooks'
import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { pixelIconDataUri, skillIconDataUri } from './skillIcons.service.js'
import { activityIcon } from './activityIcons.service.js'
import { COLD_LOGS, FIRE_ART } from '../utils/campfireArt.js'
import { milestoneText } from '../utils/milestoneShare.js'
import { dayCount, formatRange } from '../utils/dates.js'
import { formatDays, formatGp, formatHours, formatXp } from '../utils/format.js'
import { capeIcon } from './capeIcon.service.js'
import { dressCard } from '../utils/cardTheme.js'
import { capeFile, themeColours } from '../utils/themeColours.js'
import { cardArt } from './cardArt.service.js'
import { BACKDROP_ART, CLUE_ART, LAMP_ART, TITLE_LOOKS, capeArt, fireFor, lookFor, skillArt, titleArt, titleCluster, titleNumber } from '../utils/wrappedLooks.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const fontsDir = path.join(__dirname, '../assets/fonts')

const FONTS = [
  { name: 'Plus Jakarta Sans', weight: 400, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-Regular.ttf')) },
  { name: 'Plus Jakarta Sans', weight: 700, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-Bold.ttf')) },
  { name: 'Plus Jakarta Sans', weight: 800, style: 'normal', data: readFileSync(path.join(fontsDir, 'PlusJakartaSans-ExtraBold.ttf')) },
]

const WIDTH = 1200
const HEIGHT = 630

// Plain object tree in the shape satori expects (React-element-like), no
// JSX/React dependency needed on the server.
function node(type, style, children) {
  return { type, props: { style, children } }
}

// <img> takes src/width/height as top-level props, not style properties.
function image(src, width, height) {
  return { type: 'img', props: { src, width, height, style: { width, height } } }
}

// The same compact XP as the site (utils/format.js), re-exported for the previews that use it.
export { formatXp }

const COLORS = {
  green: '#7cb869',
  red: '#d98a78',
  gold: '#f0c976',
  cream: '#ece4d3',
  muted: '#a99a79',
  panel: '#211c14',
  border: '#40361f',
}

// Inline vector icons, the font has no arrow/star glyphs, and these keep
// the card independent of which characters a font happens to ship.
function svgIcon(size, color, paths, { stroke = false } = {}) {
  return {
    type: 'svg',
    props: {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      children: paths.map((d) => ({
        type: 'path',
        props: stroke
          ? { d, fill: 'none', stroke: color, strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
          : { d, fill: color },
      })),
    },
  }
}
const ICON = {
  up: 'M12 4l8 9h-5v7h-6v-7H4z',
  down: 'M12 20l-8-9h5V4h6v7h5z',
  star: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z',
  right: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
}

// "THIS WEEK'S GAINS" is only honest for a full week; a player tracked for
// three days gets "LAST 3 DAYS' GAINS" instead.
function periodTitle(startIso, endIso, period = 'week') {
  const days = dayCount(startIso, endIso)
  if (period === 'day') return "Today's gains"
  if (period === 'month') return `Last ${Math.min(days, 30)} days' gains`
  if (days >= 7) return "This week's gains"
  if (days <= 1) return "Today's gains"
  return `Last ${days} days' gains`
}

// "90 → 91" (arrow in gold) when a level was gained, otherwise just "90".
function levelProgress(start, end, size, baseColor) {
  const parts = [node('div', { color: baseColor }, String(start ?? end))]
  if (start != null && end > start) {
    parts.push(svgIcon(size, COLORS.muted, [ICON.right]))
    parts.push(node('div', { color: COLORS.gold }, String(end)))
  }
  return node('div', { display: 'flex', alignItems: 'center', gap: 8 }, parts)
}

function statTile(iconUri, label, children, highlight = false) {
  return node(
    'div',
    {
      display: 'flex',
      flex: 1,
      alignItems: 'center',
      gap: 16,
      padding: '16px 22px',
      borderRadius: 16,
      backgroundColor: COLORS.panel,
      border: `1px solid ${highlight ? COLORS.gold : COLORS.border}`,
    },
    [
      iconUri ? image(iconUri, 40, 40) : null,
      node('div', { display: 'flex', flexDirection: 'column', flex: 1 }, [
        node('div', { fontSize: 17, color: COLORS.muted }, label),
        ...children,
      ]),
    ].filter(Boolean),
  )
}

async function buildOverallStats(topSkills) {
  const icons = await Promise.all(topSkills.map((s) => skillIconDataUri(s.skill)))
  return topSkills.map((s, i) =>
    statTile(icons[i], s.skill, [
      node('div', { display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 24, fontWeight: 700 }, [
        node('div', { color: COLORS.green }, `+${formatXp(s.xp)}`),
        node('div', { fontSize: 16, color: COLORS.muted, fontWeight: 400 }, 'xp'),
      ]),
      node('div', { display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, color: COLORS.muted, marginTop: 2 }, [
        node('div', {}, 'Level'),
        levelProgress(s.levelStart, s.levelEnd, 16, COLORS.cream),
      ]),
    ]),
  )
}

// A skill that reached 99 during this period (a card for a skill you were already 99 in is not celebrated).
const reachedNew99 = (data) => data.skill !== 'Overall' && data.level >= 99 && (data.levelStart ?? data.level - (data.levelGained || 0)) < 99

function celebrationChip() {
  return node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 14,
      padding: '7px 16px',
      borderRadius: 999,
      backgroundColor: 'rgba(240, 201, 118, 0.12)',
      border: `1px solid ${COLORS.gold}`,
      fontSize: 20,
      fontWeight: 700,
      color: COLORS.gold,
    },
    [svgIcon(20, COLORS.gold, [ICON.star]), node('div', {}, 'New 99!')],
  )
}

function buildSkillStats(data) {
  const levelTile = statTile(null, 'Level', [
    node('div', { display: 'flex', fontSize: 26, fontWeight: 700 }, [
      levelProgress(data.levelStart ?? data.level - (data.levelGained || 0), data.level, 20, COLORS.cream),
    ]),
    ...(data.totalXp != null ? [node('div', { fontSize: 17, color: COLORS.muted, marginTop: 2 }, `${Math.round(data.totalXp).toLocaleString('en-US')} XP total`)] : []),
  ], reachedNew99(data))

  // Always two tiles. Older frozen cards have no progress data, so they fall back to a plain rank tile.
  if (data.progressPct == null) {
    const rankTile =
      data.rankGained != null
        ? statTile(null, 'Rank climbed', [node('div', { fontSize: 26, fontWeight: 700, color: data.rankGained > 0 ? COLORS.green : COLORS.cream }, `${data.rankGained > 0 ? '+' : ''}${data.rankGained.toLocaleString('en-US')}`)])
        : statTile(null, 'Rank', [node('div', { fontSize: 26, fontWeight: 700, color: COLORS.muted }, 'Unranked')])
    return [levelTile, rankTile]
  }

  const pct = data.progressPct
  const progressTile = statTile(null, data.goalIs200m ? 'Progress to 200M' : `Progress to ${data.nextLabel}`, [
    node('div', { display: 'flex', alignItems: 'baseline', gap: 12 }, [
      node('div', { fontSize: 26, fontWeight: 700, color: COLORS.gold }, `${pct}%`),
      node('div', { fontSize: 17, color: COLORS.muted }, `${Math.round(data.xpToNext).toLocaleString('en-US')} XP to go`),
    ]),
    node('div', { display: 'flex', width: '100%', height: 8, borderRadius: 999, backgroundColor: '#352d1d', marginTop: 8 }, [
      node('div', { display: 'flex', width: `${Math.max(pct, 2)}%`, height: 8, borderRadius: 999, backgroundColor: COLORS.gold }, []),
    ]),
  ])
  return [levelTile, progressTile]
}

// One chip under the headline: a personal best, or how this period moved
// against the previous one. Nothing when there's nothing fair to compare.
const COMPARE_LABEL = { day: 'vs. yesterday', week: 'vs. previous week', month: 'vs. previous 30 days' }
function comparisonChip(comparison, period = 'week') {
  if (!comparison) return null
  let icon
  let color
  let text
  if (comparison.personalBest) {
    icon = svgIcon(20, COLORS.gold, [ICON.star])
    color = COLORS.gold
    text = 'New personal best!'
  } else if (comparison.pct != null && comparison.pct !== 0) {
    const up = comparison.pct > 0
    icon = svgIcon(18, up ? COLORS.green : COLORS.red, [up ? ICON.up : ICON.down])
    color = up ? COLORS.green : COLORS.red
    // A shortened week or month compares with the equally long stretch before it.
    const full = period === 'week' ? 7 : period === 'month' ? 30 : 1
    const label = comparison.days && comparison.days < full ? `vs. previous ${comparison.days} days` : COMPARE_LABEL[period] || COMPARE_LABEL.week
    text = `${Math.abs(comparison.pct)}% ${label}`
  } else {
    return null
  }
  return node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 14,
      padding: '7px 16px',
      borderRadius: 999,
      backgroundColor: COLORS.panel,
      border: `1px solid ${COLORS.border}`,
      fontSize: 20,
      fontWeight: 700,
      color,
    },
    [icon, node('div', {}, text)],
  )
}

// Daily xp bars, fills the card's right-hand side and makes every card
// look different. The biggest day is gold.
function dailyChart(daily) {
  if (!daily || daily.length < 2) return null
  const max = Math.max(...daily.map((d) => d.xp))
  if (max <= 0) return null
  const best = daily.find((d) => d.xp === max)
  const many = daily.length > 10 // monthly card: thin bars, only the date range is labelled
  const shortDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  const CHART_H = 120
  return node('div', { display: 'flex', flexDirection: 'column', width: 500 }, [
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }, [
      node('div', { fontSize: 18, color: COLORS.muted, letterSpacing: '0.04em', textTransform: 'uppercase' }, 'Daily xp'),
      node('div', { display: 'flex', gap: 8, fontSize: 18, color: COLORS.muted }, [
        node('div', {}, `Best day · ${many ? shortDate(best.date) : best.label}`),
        node('div', { color: COLORS.gold, fontWeight: 700 }, `+${formatXp(best.xp)}`),
      ]),
    ]),
    node(
      'div',
      { display: 'flex', alignItems: 'flex-end', gap: many ? 3 : 10, height: CHART_H },
      daily.map((d) =>
        node(
          'div',
          {
            display: 'flex',
            flex: 1,
            height: Math.max(Math.round((d.xp / max) * CHART_H), 5),
            borderRadius: many ? 3 : 6,
            backgroundColor: d.xp === max ? COLORS.gold : d.xp > 0 ? COLORS.green : '#352d1d',
            opacity: d.xp === max ? 1 : 0.85,
          },
          [],
        ),
      ),
    ),
    many
      ? node('div', { display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 16, color: COLORS.muted }, [
          node('div', {}, shortDate(daily[0].date)),
          node('div', {}, shortDate(daily[daily.length - 1].date)),
        ])
      : node(
          'div',
          { display: 'flex', gap: 10, marginTop: 8 },
          daily.map((d) =>
            node('div', { display: 'flex', flex: 1, justifyContent: 'center', fontSize: 16, color: COLORS.muted }, d.label.slice(0, 3)),
          ),
        ),
  ])
}

// Rising-line mark with a TickGains wordmark, deliberately not a bare
// checkmark in a box, which reads as a checkbox.
function brandBadge() {
  const badge = node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 20px 8px 16px',
      borderRadius: 999,
      backgroundColor: COLORS.panel,
      border: `1px solid ${COLORS.border}`,
    },
    [
      svgIcon(26, COLORS.gold, ['M3 17l6-6 4 4 8-9', 'M15 6h6v6'], { stroke: true }),
      node('div', { display: 'flex', fontSize: 24, fontWeight: 800 }, [
        node('div', { color: COLORS.cream }, 'Tick'),
        node('div', { color: COLORS.gold }, 'Gains'),
      ]),
    ],
  )
  return { ...badge, brand: true }
}

// Header line under the player name: [overall icon] Level 2,238  XP: 220,982,542
// Labels are regular weight, the numbers are bold.
function overallLine(data, iconUri) {
  const label = (t) => node('div', { color: COLORS.muted, fontWeight: 400 }, t)
  const value = (t) => node('div', { color: COLORS.cream, fontWeight: 700 }, t)
  return node('div', { display: 'flex', alignItems: 'center', gap: 8, fontSize: 20, marginTop: 6 }, [
    ...(iconUri ? [image(iconUri, 22, 22)] : []),
    ...(data.overallLevel ? [label('Level'), value(data.overallLevel.toLocaleString('en-US')), node('div', { width: 10, display: 'flex' }, [])] : []),
    label('XP:'),
    value(Math.round(data.overallXp).toLocaleString('en-US')),
  ])
}

async function buildWeeklyCardTree(data) {
  const { displayName, skill, xpGained, periodStart, periodEnd } = data
  const isOverall = skill === 'Overall'

  const [skillIconUri, overallIconUri, statTiles] = await Promise.all([
    isOverall ? Promise.resolve(null) : skillIconDataUri(skill),
    skillIconDataUri('Overall'),
    isOverall ? buildOverallStats(data.topSkills || []) : Promise.resolve(buildSkillStats(data)),
  ])

  const chart = dailyChart(data.daily)
  const chip = xpGained > 0 ? comparisonChip(data.comparison, data.period) : null
  const title = periodTitle(periodStart, periodEnd, data.period)

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 15% 0%, #241f15 0%, #16130e 55%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      // Header: eyebrow (names the skill when it isn't Overall) + player + brand
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column' }, [
          node(
            'div',
            {
              fontSize: 20,
              color: isOverall ? COLORS.muted : COLORS.gold,
              fontWeight: isOverall ? 400 : 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            },
            isOverall ? title : `${skill}: ${title}`,
          ),
          node('div', { fontSize: 42, fontWeight: 800, color: COLORS.gold, marginTop: 4 }, displayName),
          ...(data.overallXp != null ? [overallLine(data, overallIconUri)] : []),
        ]),
        brandBadge(),
      ]),

      // Headline xp (left) + daily chart (right)
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, [
          node(
            'div',
            { display: 'flex', alignItems: 'center', gap: 20 },
            [
              !isOverall && skillIconUri ? image(skillIconUri, 76, 76) : null,
              node('div', { display: 'flex', alignItems: 'baseline', gap: 14 }, [
                node('div', { fontSize: 100, fontWeight: 800, color: COLORS.green, lineHeight: 1 }, `+${formatXp(xpGained)}`),
                node('div', { fontSize: 32, fontWeight: 700, color: COLORS.muted }, 'XP'),
              ]),
            ].filter(Boolean),
          ),
          node('div', { fontSize: 24, color: COLORS.muted, marginTop: 6 }, (data.period === 'day' ? formatRange(periodEnd, periodEnd) : formatRange(periodStart, periodEnd))),
          ...(chip || reachedNew99(data)
            ? [node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [...(reachedNew99(data) ? [celebrationChip()] : []), ...(chip ? [chip] : [])])]
            : []),
        ]),
        ...(chart ? [chart] : []),
      ]),

      // Stat tiles: top skills gained (Overall) or level/rank (single skill)
      statTiles.length ? node('div', { display: 'flex', gap: 16 }, statTiles) : node('div', { display: 'flex' }, []),

      // Footer
      node('div', { display: 'flex', justifyContent: 'flex-end' }, [
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

// What a player's picture is drawn in: their theme (`worn` is { key, trimmed }, see wornThemes.service.js; nothing for the usual colours).
async function wear(tree, worn) {
  const colours = themeColours(worn)
  return colours ? dressCard(tree, colours, colours.cape ? await capeIcon(colours.cape) : null) : tree
}

// A card in one of the theme colours that nobody has to be wearing (utils/wrappedLooks.js), without a cape.
const dressLook = (tree, key) => (key ? dressCard(tree, themeColours({ key })) : tree)

// Drawing an image takes a lot of memory, so they are drawn one at a time (a burst waits in line), and an identical card is not drawn
// again for five minutes (link previews ask for the same picture over and over).
const PNG_CACHE_MS = 300_000
const PNG_CACHE_MAX = 40
// Few can wait: each picture holds the server's processor for seconds, so a long line only means pictures nobody is waiting for any more.
const MAX_WAITING = 8
const clientStore = new AsyncLocalStorage()

/** Express middleware for the picture routes: lets the drawing queue skip a picture whose visitor has already gone away. */
export function trackPictureClient(req, res, next) {
  const state = { gone: false }
  res.on('close', () => {
    if (!res.writableFinished) state.gone = true
  })
  clientStore.run(state, next)
}
const pngCache = new Map()
let drawing = Promise.resolve()
let waiting = 0

async function drawPng(tree, width = WIDTH, height = HEIGHT, out = width) {
  // Drawn in a second thread, so the website keeps answering meanwhile; on this thread only if the thread is switched off or cannot be started.
  if (threadEnabled()) {
    try {
      return await drawInThread(tree, width, height, out)
    } catch (err) {
      // A real drawing problem (a bad picture, say) is the same on this thread: say so rather than drawing it twice.
      if (!/thread/i.test(err.message)) throw err
      console.error(`[png] ${err.message} Drawing on the main thread instead.`)
    }
  }
  return drawPngHere(tree, width, height, out)
}

async function drawPngHere(tree, width, height, out) {
  const svg = await satori(tree, { width, height, fonts: FONTS })
  // satori has already drawn the text as shapes, so no fonts are needed here; loading the machine's fonts for every image used a lot of memory.
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: out }, font: { loadSystemFonts: false } })
  return resvg.render().asPng()
}

async function renderPng(tree, size = {}) {
  const { width = WIDTH, height = HEIGHT, out = width } = size
  const key = createHash('sha1').update(JSON.stringify([width, height, out, tree])).digest('hex')
  const hit = pngCache.get(key)
  if (hit && Date.now() - hit.at < PNG_CACHE_MS) return hit.png
  if (waiting >= MAX_WAITING) {
    const err = new Error('Too many pictures are being drawn right now. Try again in a moment.')
    err.status = 503
    throw err
  }
  waiting++
  const client = clientStore.getStore()
  const run = drawing.then(() => {
    if (client?.gone) {
      const err = new Error('The visitor left before this picture was drawn.')
      err.status = 499
      throw err
    }
    return drawPng(tree, width, height, out)
  })
  drawing = run.catch(() => {})
  try {
    const png = await run
    pngCache.set(key, { png, at: Date.now() })
    while (pngCache.size > PNG_CACHE_MAX) pngCache.delete(pngCache.keys().next().value)
    return png
  } finally {
    waiting--
  }
}

/** data: see cards.service.js getWeeklyCardData -> PNG Buffer. */
export async function renderWeeklyCardPng(data) {
  return renderPng(await wear(await buildWeeklyCardTree(data), data.theme))
}

// --- Personal record card ---------------------------------------------------------------------------------------

const TROPHY = ['M8 21h8M12 17v4M7 4h10v6a5 5 0 01-10 0V4z', 'M17 6h3v2a3 3 0 01-3 3', 'M7 6H4v2a3 3 0 003 3']

const dayLabel = (key, withYear = true) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) })

function recordWhen(record) {
  if (!record.start || !record.end) return ''
  if (record.start === record.end) return `Set ${dayLabel(record.end)}`
  const sameYear = record.start.slice(0, 4) === record.end.slice(0, 4)
  return `${dayLabel(record.start, !sameYear)} to ${dayLabel(record.end)}`
}

const RECORD_UNITS = { xp: 'XP', days: 'days in a row', levels: 'levels', skills: 'skills' }

async function buildRecordCardTree({ displayName, record }) {
  const isXp = record.unit === 'xp'
  const valueText = isXp ? formatXp(record.value) : record.value.toLocaleString('en-US')
  const valueColor = isXp ? COLORS.green : COLORS.gold
  const [skillUri, detailUri] = await Promise.all([
    record.skill ? skillIconDataUri(record.skill) : Promise.resolve(null),
    record.detail?.skill ? skillIconDataUri(record.detail.skill) : Promise.resolve(null),
  ])

  // A big badge on the right: the skill icon for a skill record, a trophy for everything else.
  const badge = node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: '#2a2314',
      border: `4px solid ${COLORS.gold}`,
      boxShadow: '0 0 80px rgba(240, 201, 118, 0.35)',
    },
    [skillUri ? image(skillUri, 150, 150) : svgIcon(170, COLORS.gold, TROPHY, { stroke: true })],
  )

  const chip = record.detail?.skill
    ? node(
        'div',
        { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 22, color: COLORS.cream },
        [
          detailUri ? image(detailUri, 26, 26) : null,
          node('div', { display: 'flex' }, `Mostly ${record.detail.skill}`),
          node('div', { display: 'flex', color: COLORS.green, fontWeight: 700 }, `+${formatXp(record.detail.xp)}`),
        ].filter(Boolean),
      )
    : null

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 82% 45%, #3a2e14 0%, #1d1810 42%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
          svgIcon(34, COLORS.gold, TROPHY, { stroke: true }),
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'Personal record'),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, [
          node('div', { fontSize: 44, fontWeight: 800, color: COLORS.gold }, displayName),
          node('div', { fontSize: 32, fontWeight: 700, color: COLORS.cream, marginTop: 2 }, record.title),
          node('div', { display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 14 }, [
            node('div', { fontSize: 150, fontWeight: 800, color: valueColor, lineHeight: 1 }, valueText),
            node('div', { fontSize: 36, fontWeight: 700, color: COLORS.muted }, RECORD_UNITS[record.unit] || ''),
          ]),
          node('div', { fontSize: 26, color: COLORS.muted, marginTop: 12 }, recordWhen(record)),
          ...(chip ? [node('div', { display: 'flex', marginTop: 16 }, [chip])] : []),
        ]),
        badge,
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 32, fontWeight: 800, color: COLORS.gold }, 'Think you can beat it?'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** { displayName, record } (see utils/records.js) -> PNG Buffer. */
export async function renderRecordCardPng(data) {
  return renderPng(await wear(await buildRecordCardTree(data), data.theme))
}

// --- Top gainer card ---------------------------------------------------------------------------------------------

const dayName = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })

/** { displayName, stats } (see utils/topGainers.js summarizeTopGainer) -> the tree for a "days as top gainer" card. */
async function buildTopGainerCardTree({ displayName, stats }) {
  const badge = node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: '#2a2314',
      border: `4px solid ${COLORS.gold}`,
      boxShadow: '0 0 80px rgba(240, 201, 118, 0.35)',
    },
    [svgIcon(170, COLORS.gold, TROPHY, { stroke: true })],
  )
  const chip = (label, value, color) =>
    node(
      'div',
      { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 22, color: COLORS.cream },
      [node('div', { display: 'flex' }, label), node('div', { display: 'flex', color, fontWeight: 700 }, value)],
    )
  const headline = stats.headline || { display: String(stats.days), label: stats.days === 1 ? 'day' : 'days' }
  const chips = [
    // How long the lead has lasted right now (hours while it is under a day), or the run that is still on from yesterday.
    stats.tenure && stats.tenure.text !== headline.text ? chip('Top gainer for', stats.tenure.text, COLORS.green) : null,
    !stats.tenure && stats.streak > 1 ? chip('Current run', `${stats.streak} days`, COLORS.gold) : null,
    stats.bestXp > 0 ? chip('Best day', `+${formatXp(stats.bestXp)} XP`, COLORS.green) : null,
  ].filter(Boolean)

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 82% 45%, #3a2e14 0%, #1d1810 42%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
          svgIcon(34, COLORS.gold, TROPHY, { stroke: true }),
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'Top gainer'),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, [
          node('div', { fontSize: 44, fontWeight: 800, color: COLORS.gold }, displayName),
          node('div', { display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 14 }, [
            node('div', { fontSize: 170, fontWeight: 800, color: COLORS.gold, lineHeight: 1 }, headline.display),
            node('div', { fontSize: 36, fontWeight: 700, color: COLORS.muted }, `${headline.label} as top gainer`),
          ]),
          node('div', { fontSize: 26, color: COLORS.muted, marginTop: 12 }, `Most XP of the day on TickGains${stats.firstDay ? ` since ${dayName(stats.firstDay)}` : ''}`),
          ...(chips.length ? [node('div', { display: 'flex', gap: 12, marginTop: 16 }, chips)] : []),
        ]),
        badge,
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 32, fontWeight: 800, color: COLORS.gold }, 'Think you can top it?'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

export async function renderTopGainerCardPng(data) {
  return renderPng(await wear(await buildTopGainerCardTree(data), data.theme))
}

// --- Challenge card ----------------------------------------------------------------------------------------------

const SWORDS = [
  'M14.5 17.5L3 6V3h3l11.5 11.5',
  'M13 19l6-6',
  'M16 16l4 4',
  'M19 21l2-2',
  'M14.5 6.5L18 3h3v3l-3.5 3.5',
  'M5 14l4 4',
  'M7 17l-3 3',
  'M3 19l2 2',
]

/** The skills a challenger trained most this week, as icon + name + gain chips. */
async function buildChallengeCardTree({ displayName, xpGained, overallLevel, topSkills }) {
  const gained = Number(xpGained) > 0
  const skills = (topSkills || []).slice(0, 3)
  const icons = await Promise.all(skills.map((s) => skillIconDataUri(s.skill)))

  const chips = skills.map((s, i) =>
    node(
      'div',
      { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 18px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 22, color: COLORS.cream },
      [
        icons[i] ? image(icons[i], 26, 26) : null,
        node('div', { display: 'flex' }, s.skill),
        node('div', { display: 'flex', color: COLORS.green, fontWeight: 700 }, `+${formatXp(s.xp)}`),
      ].filter(Boolean),
    ),
  )

  const badge = node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: '#2a2314',
      border: `4px solid ${COLORS.gold}`,
      boxShadow: '0 0 80px rgba(240, 201, 118, 0.35)',
    },
    [svgIcon(170, COLORS.gold, SWORDS, { stroke: true })],
  )

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 82% 45%, #3a2e14 0%, #1d1810 42%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
          svgIcon(34, COLORS.gold, SWORDS, { stroke: true }),
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'Challenge'),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, [
          node('div', { fontSize: 44, fontWeight: 800, color: COLORS.gold }, `${displayName} challenges you`),
          node('div', { fontSize: 32, fontWeight: 700, color: COLORS.cream, marginTop: 2 }, gained ? 'Beat my week' : 'Beat my total level'),
          node('div', { display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 14 }, [
            node('div', { fontSize: 150, fontWeight: 800, color: gained ? COLORS.green : COLORS.gold, lineHeight: 1 }, gained ? `+${formatXp(xpGained)}` : Number(overallLevel || 0).toLocaleString('en-US')),
            node('div', { fontSize: 36, fontWeight: 700, color: COLORS.muted }, gained ? 'XP in 7 days' : 'total level'),
          ]),
          ...(chips.length ? [node('div', { display: 'flex', gap: 12, marginTop: 24 }, chips)] : []),
        ]),
        badge,
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 32, fontWeight: 800, color: COLORS.gold }, 'Think you can beat it?'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** getWeeklyCardData (Overall) -> PNG Buffer. */
export async function renderChallengeCardPng(data) {
  return renderPng(await wear(await buildChallengeCardTree(data), data.theme))
}

// --- Goal card ---------------------------------------------------------------------------------------------------

const TARGET = ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z', 'M12 12.8a.8.8 0 100-1.6.8.8 0 000 1.6z']

async function buildGoalCardTree({ displayName, goal }) {
  const skillUri = await skillIconDataUri(goal.skill)
  const done = goal.reached
  const pct = Math.max(Math.min(goal.percent, 100), 0)
  const barW = 700

  const badge = node(
    'div',
    { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 280, height: 280, borderRadius: 140, backgroundColor: '#2a2314', border: `4px solid ${done ? COLORS.green : COLORS.gold}`, boxShadow: '0 0 80px rgba(240, 201, 118, 0.3)' },
    [skillUri ? image(skillUri, 140, 140) : svgIcon(150, COLORS.gold, TARGET, { stroke: true })],
  )

  const bar = node('div', { display: 'flex', width: barW, height: 34, borderRadius: 17, backgroundColor: '#0e0c09', border: `2px solid ${COLORS.border}`, overflow: 'hidden' }, [
    node('div', { display: 'flex', width: Math.max((barW - 4) * (pct / 100), pct > 0 ? 30 : 0), height: '100%', backgroundColor: done ? COLORS.green : COLORS.gold, borderRadius: 15 }, ''),
  ])

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 82% 45%, #3a2e14 0%, #1d1810 42%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
          svgIcon(34, COLORS.gold, TARGET, { stroke: true }),
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, done ? 'Goal reached' : 'Goal'),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }, [
          node('div', { fontSize: 40, fontWeight: 800, color: COLORS.gold }, displayName),
          node('div', { fontSize: 100, fontWeight: 800, color: COLORS.cream, lineHeight: 1.05, marginTop: 6 }, goal.title),
          node('div', { display: 'flex', alignItems: 'center', gap: 18, marginTop: 22 }, [
            bar,
            node('div', { fontSize: 44, fontWeight: 800, color: done ? COLORS.green : COLORS.gold }, `${pct}%`),
          ]),
          node('div', { fontSize: 26, color: COLORS.muted, marginTop: 14 }, done ? 'Done!' : `${formatXp(goal.currentXp)} of ${formatXp(goal.targetXp)} XP`),
        ]),
        badge,
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 30, fontWeight: 800, color: COLORS.gold }, done ? 'Next stop: the next goal.' : 'Follow my progress.'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** { displayName, goal } (see goals.service.js) -> PNG Buffer. */
export async function renderGoalCardPng(data) {
  return renderPng(await wear(await buildGoalCardTree(data), data.theme))
}

// --- Level 99 card ------------------------------------------------------------------------------------------------

async function buildLevel99CardTree({ displayName, skill, xp, rank, reachedAt }) {
  const facts = [`${Number(xp).toLocaleString('en-US')} XP`, rank ? `Rank ${Number(rank).toLocaleString('en-US')}` : null, reachedOn(reachedAt)]
  return buildBigMomentTree({ displayName, kicker: 'Level 99', lead: 'reached level 99', headline: skill, pill: '99', iconName: skill, facts })
}

const reachedOn = (at) => (at ? `Reached ${new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}` : null)

// The congratulations card shared by the level 99 and the other big milestones: who, what, and the skill's picture on a gold tile.
async function buildBigMomentTree({ displayName, kicker, lead, headline, pill: pillText, iconName, facts: list }) {
  const iconUri = await pixelIconDataUri(iconName, 200)
  const icon = iconUri ? image(iconUri, 200, 200) : null
  const facts = list.filter(Boolean).join('   ·   ')

  const tile = node(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 300,
      height: 300,
      borderRadius: 70,
      backgroundImage: 'linear-gradient(160deg, #fff2c0 0%, #f2cd78 45%, #c99634 100%)',
      border: '8px solid #e4b84f',
      // Rings only: a large blurred shadow here took over a second and most of a gigabyte to draw, so the glow is a gradient behind the tile instead.
      boxShadow: '0 0 0 8px #1a1409, 0 0 0 12px #8a6416',
    },
    [icon || svgIcon(180, '#2a1d05', [ICON.star])],
  )
  const pill = node(
    'div',
    { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px 40px 6px', marginTop: -34, borderRadius: 999, backgroundImage: 'linear-gradient(180deg, #2c210d, #17110a)', border: '5px solid #e4b84f', fontSize: 66, fontWeight: 800, color: '#fff0b8', lineHeight: 1.1, whiteSpace: 'nowrap' },
    pillText,
  )

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 80% 46%, #5a4414 0%, #2a2112 34%, #100d08 78%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
          svgIcon(34, COLORS.gold, [ICON.star]),
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, kicker),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', maxWidth: 700 }, [
          node('div', { fontSize: 38, fontWeight: 800, color: COLORS.gold }, displayName),
          node('div', { fontSize: 36, fontWeight: 700, color: COLORS.cream, marginTop: 4 }, lead),
          // The longest names are set a little smaller so they stop short of the tile.
          node('div', { fontSize: headline.length > 10 ? 98 : 116, fontWeight: 800, color: '#fff0b8', lineHeight: 1.05, marginTop: 2 }, headline),
          node('div', { fontSize: 24, color: COLORS.muted, marginTop: 18 }, facts),
        ]),
        node('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 520, height: 520, marginRight: -50, marginTop: -40, marginBottom: -40, backgroundImage: 'radial-gradient(circle, rgba(240, 201, 118, 0.5) 0%, rgba(240, 201, 118, 0.18) 38%, rgba(240, 201, 118, 0) 68%)' }, [
          node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center' }, [tile, pill]),
        ]),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 30, fontWeight: 800, color: COLORS.gold }, 'Congratulations!'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** { displayName, skill, xp, rank, reachedAt } (see level99.service.js) -> PNG Buffer. */
export async function renderLevel99CardPng(data) {
  return renderPng(await wear(await buildLevel99CardTree(data), data.theme))
}

/** A milestone from milestoneCard.service.js (200M XP, a big total level, 1B or 2B total XP) -> PNG Buffer. */
export async function renderMilestoneCardPng(data) {
  const words = milestoneText(data)
  const num = (v) => Number(v).toLocaleString('en-US')
  const facts = [
    `${num(data.xp)} XP`,
    data.rank ? `Rank ${num(data.rank)}` : null,
    reachedOn(data.reachedAt),
  ]
  return renderPng(await wear(await buildBigMomentTree({ displayName: data.displayName, ...words, iconName: data.skill || 'Overall', facts }), data.theme))
}

// --- Profile preview card (what a pasted profile link unfurls into) -------------------------------------------------

import { avatarFor } from '../utils/avatar.js'
import { spanWords, twinHeadline } from '../utils/twin.js'

const SHIELD = ['M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z']

// The generated pixel picture, drawn the same way the site draws it, so a shared link shows the same face.
function pixelAvatar(name, size) {
  const art = avatarFor(name)
  return node('div', { display: 'flex', width: size, height: size, backgroundImage: `linear-gradient(145deg, ${art.palette.bg1}, ${art.palette.bg2})` }, [
    {
      type: 'svg',
      props: {
        width: size,
        height: size,
        viewBox: '0 0 7 7',
        children: art.cells.map((c) => ({ type: 'rect', props: { x: c.x, y: c.y, width: 1, height: 1, fill: art.palette.fg, fillOpacity: c.o } })),
      },
    },
  ])
}

const chip = (children) =>
  node('div', { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 24, color: COLORS.cream }, children)

async function buildProfileCardTree(d) {
  const [highestIcon, ...skillIcons] = await Promise.all([d.highest ? skillIconDataUri(d.highest.skill) : null, ...d.topSkills.map((s) => skillIconDataUri(s.skill))])
  const AV = 230
  const picture = node(
    'div',
    { display: 'flex', width: AV, height: AV, borderRadius: 44, overflow: 'hidden', border: `4px solid ${COLORS.gold}`, boxShadow: '0 0 70px rgba(240, 201, 118, 0.3)', flexShrink: 0 },
    [d.photo ? image(d.photo, AV - 8, AV - 8) : pixelAvatar(d.username, AV - 8)],
  )

  // The marks next to the name: the gold shield for founders and admins, a green tick for any other claimed profile.
  const marks = d.badge
    ? [svgIcon(46, COLORS.gold, SHIELD)]
    : d.claimed
      ? [node('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.green }, [svgIcon(28, '#16130e', ['M5.5 12.5l4 4 9-9.5'], { stroke: true })])]
      : []

  const stats = [
    chip([node('div', { display: 'flex', color: COLORS.muted }, 'Overall'), node('div', { display: 'flex', fontWeight: 800 }, d.overallLevel.toLocaleString('en-US'))]),
    chip([node('div', { display: 'flex', fontWeight: 800 }, formatXp(d.overallXp)), node('div', { display: 'flex', color: COLORS.muted }, 'XP')]),
    ...(d.overallRank ? [chip([node('div', { display: 'flex', color: COLORS.muted }, 'Rank'), node('div', { display: 'flex', fontWeight: 800 }, `#${d.overallRank.toLocaleString('en-US')}`)])] : []),
  ]

  // The headline: this week's gain when there is one, otherwise the player's strongest skill.
  const headline = d.weekXp > 0
    ? [node('div', { fontSize: 78, fontWeight: 800, color: COLORS.green, lineHeight: 1 }, `+${formatXp(d.weekXp)}`), node('div', { fontSize: 30, fontWeight: 700, color: COLORS.muted, marginLeft: 14, marginTop: 28 }, 'XP this week')]
    : d.highest
      ? [node('div', { fontSize: 60, fontWeight: 800, color: COLORS.gold, lineHeight: 1.1 }, `${d.highest.skill} ${d.highest.level}`), node('div', { fontSize: 28, fontWeight: 700, color: COLORS.muted, marginLeft: 14, marginTop: 22 }, 'highest skill')]
      : []

  const topChips = d.topSkills.map((s, i) =>
    chip([skillIcons[i] ? image(skillIcons[i], 28, 28) : null, node('div', { display: 'flex' }, s.skill), node('div', { display: 'flex', color: COLORS.green, fontWeight: 800 }, `+${formatXp(s.xp)}`)].filter(Boolean)),
  )
  if (!topChips.length && d.highest && d.weekXp > 0) topChips.push(chip([highestIcon ? image(highestIcon, 30, 30) : null, node('div', { display: 'flex' }, `Highest: ${d.highest.skill} ${d.highest.level}`)].filter(Boolean)))

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '40px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 18% 40%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'OSRS player profile'),
        brandBadge(),
      ]),

      node('div', { display: 'flex', alignItems: 'center', gap: 44 }, [
        picture,
        node('div', { display: 'flex', flexDirection: 'column', flex: 1 }, [
          node('div', { display: 'flex', alignItems: 'center', gap: 16 }, [node('div', { fontSize: 72, fontWeight: 800, color: COLORS.gold, lineHeight: 1.05 }, d.displayName), ...marks]),
          node('div', { display: 'flex', gap: 12, marginTop: 18 }, stats),
          node('div', { display: 'flex', alignItems: 'baseline', marginTop: 26 }, headline),
          ...(topChips.length ? [node('div', { display: 'flex', gap: 10, marginTop: 22 }, topChips)] : []),
        ]),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 28, fontWeight: 800, color: COLORS.gold }, 'XP history, records, goals and more'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** getProfileCardData(...) -> PNG Buffer. */
export async function renderProfileCardPng(data) {
  return renderPng(await wear(await buildProfileCardTree(data), data.theme))
}

// --- Shared plan card (what a pasted plan link unfurls into) -----------------------------------------------------------

const planHours = formatHours
const planGp = formatGp
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

async function buildPlanCardTree({ name, rsn, mode, summary, plan }) {
  const goals = summary.goals?.length ? summary.goals : plan.goals.map((g) => ({ skill: g.skill, fromLevel: 1, toLevel: 99 }))
  const shown = goals.slice(0, 10)
  const icons = await Promise.all(shown.map((g) => skillIconDataUri(g.skill)))
  const title = clip(name, 40)
  const tile = (label, value, color) =>
    node('div', { display: 'flex', flexDirection: 'column', padding: '14px 22px', borderRadius: 18, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, flexShrink: 0 }, [
      node('div', { fontSize: 20, fontWeight: 700, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }, label),
      node('div', { display: 'flex', fontSize: 40, fontWeight: 800, color, marginTop: 4, whiteSpace: 'nowrap' }, value),
    ])
  const days = summary.days != null ? `${summary.days.toLocaleString('en-US')} day${summary.days === 1 ? '' : 's'}` : '-'

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '44px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 85% 20%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 14 }, [
          node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'Training plan'),
          node('div', { display: 'flex', fontSize: 20, fontWeight: 700, color: mode === 'live' ? COLORS.green : COLORS.muted, padding: '4px 14px', borderRadius: 999, border: `1px solid ${mode === 'live' ? COLORS.green : COLORS.border}` }, mode === 'live' ? 'Live progress' : 'Static plan'),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', flexDirection: 'column' }, [
        node('div', { display: 'flex', fontSize: title.length > 24 ? 62 : 80, fontWeight: 800, color: COLORS.cream, lineHeight: 1.05 }, title),
        rsn ? node('div', { display: 'flex', fontSize: 34, fontWeight: 700, color: COLORS.gold, marginTop: 8 }, `by ${rsn}`) : null,
        node(
          'div',
          { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 24 },
          [
            ...shown.map((g, i) =>
              node('div', { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 24, fontWeight: 700 }, [
                icons[i] ? image(icons[i], 28, 28) : null,
                node('div', { display: 'flex' }, `${g.toLevel}`),
              ].filter(Boolean)),
            ),
            goals.length > shown.length ? node('div', { display: 'flex', alignItems: 'center', fontSize: 22, color: COLORS.muted, padding: '6px 8px' }, `+${goals.length - shown.length} more`) : null,
          ].filter(Boolean),
        ),
      ].filter(Boolean)),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        node('div', { display: 'flex', gap: 14 }, [
          // A plan link without the totals (made before they were added to links) shows the XP to go instead of blanks.
          ...(summary.totalHours == null && summary.totalXp ? [tile('XP to go', formatXp(summary.totalXp), COLORS.cream), tile('Skills', String(goals.length), COLORS.gold)] : []),
          ...(summary.totalHours != null ? [tile('Training time', planHours(summary.totalHours), COLORS.cream)] : []),
          ...(summary.totalHours != null || summary.netGp != null ? [tile('Net GP', planGp(summary.netGp), summary.netGp != null && summary.netGp < 0 ? '#e58a7c' : COLORS.green)] : []),
          ...(summary.totalHours != null ? [tile(`At ${plan.hoursPerDay} h/day`, days, COLORS.gold)] : []),
        ]),
        node('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }, [
          node('div', { display: 'flex', fontSize: 24, fontWeight: 800, color: COLORS.gold, whiteSpace: 'nowrap' }, 'Use this plan, free'),
          node('div', { display: 'flex', fontSize: 22, color: '#d8ccae', fontWeight: 700, marginTop: 4 }, 'tickgains.com'),
        ]),
      ]),
    ],
  )
}

/** A public share (see sharedPlans.js publicShape) -> PNG Buffer. */
export async function renderPlanCardPng(share) {
  return renderPng(await buildPlanCardTree(share))
}


// --- Clan invite card (what an invite link unfurls into, and what is shared as a picture) -----------------------------

const monthDay = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

async function buildClanInviteTree(d) {
  const AV = 50
  const overallIcon = await skillIconDataUri('Overall').catch(() => null)
  const nameSize = d.name.length <= 16 ? 78 : d.name.length <= 26 ? 62 : 48

  const memberRow = (m) =>
    node('div', { display: 'flex', alignItems: 'center', gap: 14 }, [
      node('div', { display: 'flex', width: AV, height: AV, borderRadius: 13, overflow: 'hidden', border: `2px solid ${COLORS.border}`, flexShrink: 0 }, [m.photo ? image(m.photo, AV - 4, AV - 4) : pixelAvatar(m.username, AV - 4)]),
      node('div', { display: 'flex', flexDirection: 'column', flex: 1 }, [
        node('div', { display: 'flex', fontSize: 26, fontWeight: 800, color: COLORS.cream }, clip(m.displayName, 14)),
        m.overallLevel
          ? node('div', { display: 'flex', alignItems: 'center', gap: 6, fontSize: 20, color: COLORS.muted }, [...(overallIcon ? [image(overallIcon, 20, 20)] : []), `Overall ${m.overallLevel.toLocaleString('en-US')}`])
          : node('div', { display: 'flex', fontSize: 20, color: COLORS.muted }, 'New to TickGains'),
      ]),
      ...(m.weekGain > 0 ? [node('div', { display: 'flex', fontSize: 24, fontWeight: 800, color: COLORS.green }, `+${formatXp(m.weekGain)}`)] : []),
    ])

  const compTile = (c) =>
    node('div', { display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderRadius: 18, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}` }, [
      svgIcon(36, COLORS.gold, TROPHY, { stroke: true }),
      node('div', { display: 'flex', flexDirection: 'column' }, [
        node('div', { display: 'flex', fontSize: 30, fontWeight: 800, color: COLORS.cream }, c.label),
        node('div', { display: 'flex', fontSize: 21, color: COLORS.muted }, c.status === 'running' ? `Running now, ends ${monthDay(c.endsAt)}` : `Starts ${monthDay(c.startsAt)}, ends ${monthDay(c.endsAt)}`),
      ]),
    ])
  const noComp = node('div', { display: 'flex', fontSize: 24, color: COLORS.muted }, 'XP competitions between the clan, no account needed')

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '40px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 15% 35%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'You are invited to join'),
        brandBadge(),
      ]),

      node('div', { display: 'flex', gap: 40, alignItems: 'stretch' }, [
        node('div', { display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', gap: 18 }, [
          node('div', { display: 'flex', fontSize: nameSize, fontWeight: 800, color: COLORS.gold, lineHeight: 1.05 }, clip(d.name, 40)),
          ...(d.description ? [node('div', { display: 'flex', fontSize: 26, color: '#d8ccae', lineHeight: 1.35 }, clip(d.description, 110))] : []),
          node('div', { display: 'flex', gap: 10 }, [chip([node('div', { display: 'flex', fontWeight: 800 }, d.memberCount.toLocaleString('en-US')), node('div', { display: 'flex', color: COLORS.muted }, d.memberCount === 1 ? 'member' : 'members')])]),
          node('div', { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 6 }, d.competitions.length ? d.competitions.map(compTile) : [noComp]),
        ]),

        node('div', { display: 'flex', flexDirection: 'column', width: 470, padding: '18px 24px', borderRadius: 26, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, gap: 9, flexShrink: 0 }, [
          node('div', { display: 'flex', fontSize: 20, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.12em', textTransform: 'uppercase' }, 'Already in the clan'),
          ...d.members.map(memberRow),
          ...(d.moreMembers > 0 ? [node('div', { display: 'flex', fontSize: 22, fontWeight: 700, color: COLORS.gold }, `and ${d.moreMembers.toLocaleString('en-US')} more`)] : []),
        ]),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 28, fontWeight: 800, color: COLORS.gold }, d.acceptingRequests === false ? 'Not taking new requests right now' : 'Ask to join with your RuneScape name'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** getInviteCardData(...) -> PNG Buffer. */
export async function renderClanInviteCardPng(data) {
  return renderPng(await buildClanInviteTree(data))
}


// --- Clan Wrapped card (a clan's year in review, shared as a picture) ----------------------------------------------------------

async function buildClanWrappedTree(w) {
  const AV = 46
  const skill = w.skills[0]
  const icon = skill ? await skillIconDataUri(skill.name).catch(() => null) : null
  // The picture has room for five, however many the page lists.
  const gainers = w.topGainers.slice(0, 5)
  const top = Math.max(...gainers.map((g) => g.xp), 1)
  const BAR = 250
  const nameSize = w.clan.name.length <= 20 ? 58 : w.clan.name.length <= 32 ? 46 : 38
  const dayText = w.busiestDay ? new Date(`${w.busiestDay.day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' }) : ''

  const row = (g, i) =>
    node('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
      node('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 20, flexShrink: 0, fontSize: 22, fontWeight: 800, color: i === 0 ? '#1a1407' : COLORS.cream, backgroundColor: i === 0 ? COLORS.gold : '#2c2517' }, String(i + 1)),
      node('div', { display: 'flex', width: AV, height: AV, borderRadius: 12, overflow: 'hidden', border: `2px solid ${COLORS.border}`, flexShrink: 0 }, [pixelAvatar(g.username, AV - 4)]),
      node('div', { display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }, [
        node('div', { display: 'flex', fontSize: 27, fontWeight: 800, color: i === 0 ? COLORS.gold : COLORS.cream }, clip(g.displayName, 16)),
        node('div', { display: 'flex', width: BAR, height: 8, borderRadius: 4, backgroundColor: '#2c2517' }, [
          node('div', { display: 'flex', width: Math.max(Math.round((g.xp / top) * BAR), 10), height: 8, borderRadius: 4, backgroundColor: i === 0 ? COLORS.gold : COLORS.green }, ''),
        ]),
      ]),
      node('div', { display: 'flex', fontSize: 30, fontWeight: 800, color: COLORS.green }, `+${formatXp(g.xp)}`),
    ])

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '40px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 15% 30%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, `Clan Wrapped ${w.year}`),
        brandBadge(),
      ]),
      node('div', { display: 'flex', gap: 44, alignItems: 'stretch' }, [
        node('div', { display: 'flex', flexDirection: 'column', width: 470, justifyContent: 'center', gap: 16, flexShrink: 0 }, [
          node('div', { display: 'flex', fontSize: nameSize, fontWeight: 800, color: COLORS.cream, lineHeight: 1.05 }, clip(w.clan.name, 40)),
          node('div', { display: 'flex', fontSize: 84, fontWeight: 800, color: COLORS.gold, lineHeight: 1 }, formatXp(w.totalXp)),
          node('div', { display: 'flex', fontSize: 28, fontWeight: 700, color: '#d8ccae' }, 'XP gained as a clan'),
          node('div', { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }, [
            chip([node('div', { display: 'flex', fontWeight: 800 }, String(w.activeMembers)), node('div', { display: 'flex', color: COLORS.muted }, w.activeMembers === 1 ? 'active member' : 'active members')]),
            ...(w.ninetyNines.count ? [chip([node('div', { display: 'flex', fontWeight: 800 }, String(w.ninetyNines.count)), node('div', { display: 'flex', color: COLORS.muted }, w.ninetyNines.count === 1 ? 'level 99' : 'level 99s')])] : []),
            ...(skill ? [chip([...(icon ? [image(icon, 26, 26)] : []), node('div', { display: 'flex', fontWeight: 800 }, skill.name), node('div', { display: 'flex', color: COLORS.muted }, 'most trained')])] : []),
          ]),
        ]),
        node('div', { display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, padding: '22px 28px', borderRadius: 26, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, gap: 13 }, [
          node('div', { display: 'flex', fontSize: 20, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.12em', textTransform: 'uppercase' }, 'Top gainers of the year'),
          ...gainers.map(row),
        ]),
      ]),
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', fontSize: 26, fontWeight: 800, color: COLORS.gold }, w.busiestDay ? `Busiest day: ${dayText}, +${formatXp(w.busiestDay.xp)}` : 'See the clan\'s whole year'),
        node('div', { display: 'flex', fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** getClanWrapped(...) -> PNG Buffer. */
export async function renderClanWrappedCardPng(w) {
  return renderPng(await buildClanWrappedTree(w))
}

// --- Competition card (what a competition link unfurls into, and what is shared as a picture) ------------------------------

async function buildCompetitionCardTree(d) {
  const AV = 46
  const icon = await skillIconDataUri(d.skill).catch(() => null)
  const top = Math.max(...d.rows.map((r) => r.gain), 0)
  const live = d.status === 'running'
  const nameSize = d.title.length <= 26 ? 60 : d.title.length <= 40 ? 48 : 38
  const BAR = 230

  const row = (r) => {
    const first = r.rank === 1 && r.gain > 0 && !r.pending
    return node('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
      node('div', { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 20, flexShrink: 0, fontSize: 22, fontWeight: 800, color: first ? '#1b1508' : COLORS.cream, backgroundColor: first ? COLORS.gold : COLORS.panel, border: `1px solid ${first ? COLORS.gold : COLORS.border}` }, String(r.rank)),
      node('div', { display: 'flex', width: AV, height: AV, borderRadius: 12, overflow: 'hidden', border: `2px solid ${COLORS.border}`, flexShrink: 0 }, [pixelAvatar(r.username, AV - 4)]),
      node('div', { display: 'flex', flexDirection: 'column', flex: 1, gap: 6 }, [
        node('div', { display: 'flex', fontSize: 27, fontWeight: 800, color: first ? COLORS.gold : COLORS.cream }, clip(r.displayName, 16)),
        node('div', { display: 'flex', width: BAR, height: 8, borderRadius: 4, backgroundColor: '#2c2517' }, [
          node('div', { display: 'flex', width: top > 0 && !r.pending ? Math.max(Math.round((r.gain / top) * BAR), r.gain > 0 ? 10 : 0) : 0, height: 8, borderRadius: 4, backgroundColor: first ? COLORS.gold : COLORS.green }, ''),
        ]),
      ]),
      node('div', { display: 'flex', fontSize: 30, fontWeight: 800, color: r.gain > 0 ? COLORS.green : COLORS.muted }, r.pending ? 'Waiting' : r.gain > 0 ? `+${formatXp(r.gain)}` : '0'),
    ])
  }

  return node(
    'div',
    {
      width: WIDTH,
      height: HEIGHT,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '40px 56px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 15% 30%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    [
      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { display: 'flex', alignItems: 'center', gap: 14 }, [
          node('div', { display: 'flex', fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, clip(d.clanName, 30)),
          node('div', { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 14px', borderRadius: 999, border: `1px solid ${live ? COLORS.green : COLORS.border}`, fontSize: 19, fontWeight: 800, color: live ? COLORS.green : COLORS.muted, textTransform: 'uppercase', letterSpacing: '0.08em' }, d.statusLabel),
        ]),
        brandBadge(),
      ]),

      node('div', { display: 'flex', gap: 44, alignItems: 'stretch' }, [
        node('div', { display: 'flex', flexDirection: 'column', width: 440, justifyContent: 'center', gap: 20, flexShrink: 0 }, [
          node('div', { display: 'flex', alignItems: 'center', gap: 18 }, [icon ? image(icon, 54, 54) : svgIcon(54, COLORS.gold, TROPHY, { stroke: true })]),
          node('div', { display: 'flex', fontSize: nameSize, fontWeight: 800, color: COLORS.gold, lineHeight: 1.05 }, clip(d.title, 60)),
          node('div', { display: 'flex', fontSize: 30, fontWeight: 800, color: COLORS.cream, lineHeight: 1.25 }, clip(d.headline, 60)),
          node('div', { display: 'flex', flexWrap: 'wrap', gap: 10 }, [
            chip([node('div', { display: 'flex', fontWeight: 800 }, d.metricLabel)]),
            chip([node('div', { display: 'flex', fontWeight: 800 }, d.entrants.toLocaleString('en-US')), node('div', { display: 'flex', color: COLORS.muted }, d.entrants === 1 ? 'player' : 'players')]),
            chip([node('div', { display: 'flex', color: live ? COLORS.green : COLORS.cream, fontWeight: 700 }, d.timeLabel)]),
          ]),
        ]),
        node('div', { display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, padding: '22px 28px', borderRadius: 26, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, gap: 16 }, [
          node('div', { display: 'flex', fontSize: 20, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.12em', textTransform: 'uppercase' }, d.status === 'finished' ? 'Final standings' : 'Leaderboard'),
          ...(d.rows.length ? d.rows.map(row) : [node('div', { display: 'flex', fontSize: 26, color: COLORS.muted }, 'Nobody is taking part yet')]),
        ]),
      ]),

      node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        node('div', { fontSize: 28, fontWeight: 800, color: COLORS.gold }, d.status === 'finished' || d.status === 'cancelled' ? 'See the full results' : 'Join in with your RuneScape name'),
        node('div', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com'),
      ]),
    ],
  )
}

/** getCompetitionShareData(...) -> PNG Buffer. */
export async function renderCompetitionCardPng(data) {
  return renderPng(await buildCompetitionCardTree(data))
}

// --- TickGains Wrapped ---------------------------------------------------------------------------------------------

// The pictures from the year in review are the story itself: the same 480 x 780 card the site shows (views/WrappedView.vue, the .wr-* styles),
// laid out in the site's own pixels and drawn out at 1080 wide so it stays sharp.
const STORY = { width: 480, height: 780, out: 1080 }
// The same slide at 9:16 (1080 x 1920), for Instagram, TikTok and Snapchat Stories, with room top and bottom for those apps' own buttons.
const STORY_TALL = { width: 480, height: 853, out: 1080 }
const STORY_COLORS = { gold: '#d9af52', goldBright: '#f0c976', border: '#40361f', borderStrong: '#5c4e2a' }
const dayLong = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' })
const dayShort = (key) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const rangeText = (a, b) => (a === b ? dayShort(a) : `${dayShort(a)} to ${dayShort(b)}`)

const text = (value, style) => node('div', { display: 'flex', boxSizing: 'border-box', justifyContent: 'center', textAlign: 'center', ...style }, value)
const row = (style, children) => node('div', { display: 'flex', boxSizing: 'border-box', alignItems: 'center', ...style }, children.filter(Boolean))
const column = (style, children) => node('div', { display: 'flex', boxSizing: 'border-box', flexDirection: 'column', alignItems: 'center', ...style }, children.filter(Boolean))

const kicker = (value, spacing = '0.12em') => text(value, { fontSize: 13, fontWeight: 800, color: COLORS.muted, letterSpacing: spacing, textTransform: 'uppercase' })
const bigText = (value, size, color = STORY_COLORS.goldBright) => text(value, { fontSize: size, fontWeight: 800, color, lineHeight: 1 })
const title = (value, size = 54, color = STORY_COLORS.goldBright) => text(value, { fontSize: size, fontWeight: 800, color, lineHeight: 1.08, maxWidth: 430 })
const unit = (value) => text(value, { fontSize: 22, fontWeight: 800, color: COLORS.muted })
const lede = (value) => text(value, { fontSize: 16, color: COLORS.cream, maxWidth: 340, lineHeight: 1.4 })
const sub = (value) => text(value, { fontSize: 14, color: COLORS.muted })
const fun = (value, big = false) => text(value, { fontSize: big ? 17 : 14, fontWeight: 700, color: STORY_COLORS.goldBright, padding: big ? '8px 18px' : '6px 14px', borderRadius: 999, backgroundColor: 'rgba(217,175,82,0.12)', ...(big ? { marginTop: 10 } : {}) })
const xpBig = (value, size) => row({ alignItems: 'baseline', gap: 8 }, [bigText(value, size, COLORS.green), text('XP', { fontSize: Math.round(size * 0.35), fontWeight: 700, color: COLORS.muted })])
const star = (size, color) => svgIcon(size, color, [ICON.star])

const facts = (list) =>
  row({ justifyContent: 'center', gap: 26 }, list.filter(Boolean).map(([label, value, color]) =>
    column({ gap: 2 }, [
      text(label, { fontSize: 12, fontWeight: 700, color: COLORS.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }),
      text(value, { fontSize: 22, fontWeight: 800, color: color || STORY_COLORS.goldBright }),
    ]),
  ))

const pill = (children, style = {}) => row({ gap: 8, padding: '8px 16px', borderRadius: 999, border: `1px solid ${STORY_COLORS.border}`, fontSize: 14, fontWeight: 700, color: COLORS.cream, ...style }, children)

/** A few pieces of confetti, always in the same places, for the slides that have it on the site: down both edges, clear of the words. */
const confetti = () =>
  Array.from({ length: 28 }, (_, i) =>
    node('div', { display: 'flex', position: 'absolute', left: (i % 2 ? 442 : 8) + ((i * 13) % 24), top: 96 + ((i * 211) % 610), width: 5 + (i % 3) * 2, height: 9 + (i % 4) * 2, borderRadius: 2, opacity: 0.7, backgroundColor: [STORY_COLORS.goldBright, COLORS.green, '#fff1c4', '#e08a4b'][i % 4], transform: `rotate(${(i * 47) % 360}deg)` }, []),
  )

const spark = (left, top, size) => node('div', { display: 'flex', position: 'absolute', left, top, width: size, height: size, borderRadius: size, backgroundColor: STORY_COLORS.goldBright, boxShadow: '0 0 12px 3px rgba(240,201,118,0.7)' }, [])

// Game art at a given height or width, keeping its shape.
const artTall = (art, height) => image(art.uri, Math.round(height * art.ratio), height)
const artWide = (art, width) => image(art.uri, width, Math.round(width / art.ratio))
// Very faint, up in a corner behind everything, so each slide is told apart at a glance without anything to read through.
const backdrop = (child) => (child ? node('div', { display: 'flex', position: 'absolute', right: -40, top: 52, opacity: 0.07 }, [child]) : null)

async function backdropFor(data, slide) {
  if (BACKDROP_ART[slide]) {
    const art = await cardArt(BACKDROP_ART[slide])
    return backdrop(art ? artTall(art, 230) : null)
  }
  const skill = slide === 'skill' ? data.skills[0]?.skill : slide === 'day' ? data.bestDay?.skill : slide === 'levels' ? 'Overall' : ''
  const icon = skill ? await pixelIconDataUri(skill, 240) : null
  return backdrop(icon ? image(icon, 210, 210) : null)
}

// Big art for a slide: as large as fits the box, in a soft glow of the slide's colour. Null when the picture cannot be had.
const glowing = (art, maxWidth, maxHeight) => {
  if (!art) return null
  const height = Math.round(Math.min(maxHeight, maxWidth / art.ratio))
  // The glow is a square of its own that fades out before its edges, so no box shows. (A large blurred shadow here crashes the renderer.)
  const side = height + 8
  return row({ justifyContent: 'center', width: 420, height: side, position: 'relative' }, [
    node('div', { display: 'flex', position: 'absolute', left: Math.round(210 - side / 2), top: 0, width: side, height: side, backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(240,201,118,0.3) 0%, rgba(240,201,118,0) 66%)' }, []),
    artTall(art, height),
  ])
}
const bigArt = async (file, maxWidth, maxHeight) => (file ? glowing(await cardArt(file), maxWidth, maxHeight) : null)

// The player's face in a small square, for the foot of every slide after the first.
const smallFace = (data) => node('div', { display: 'flex', width: 28, height: 28, flexShrink: 0, borderRadius: 9, border: `1px solid ${STORY_COLORS.gold}`, overflow: 'hidden' }, [data.photo ? image(data.photo, 26, 26) : pixelAvatar(data.username, 26)])

/** The frame every slide sits in: the Wrapped mark and the brand, the slide, and whose it is. A picture, so none of the story's controls. */
function storyFrame(data, slide, body, { extras = [], footLeft = data.displayName, gap = 10, face = true } = {}) {
  return node(
    'div',
    { width: STORY.width, height: (data.tall ? STORY_TALL : STORY).height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: data.tall ? '58px 22px 54px' : '22px 22px 14px', backgroundColor: '#16130e', backgroundImage: 'radial-gradient(circle at 80% 8%, #3a2e14 0%, #1d1810 48%, #0e0c09 100%)', fontFamily: 'Plus Jakarta Sans', color: COLORS.cream, position: 'relative', overflow: 'hidden' },
    [
      ...extras,
      row({ justifyContent: 'space-between', marginBottom: 8 }, [
        row({ gap: 8 }, [star(16, STORY_COLORS.goldBright), text(`Wrapped ${data.year}`, { fontSize: 13, fontWeight: 800, color: STORY_COLORS.goldBright, letterSpacing: '0.14em', textTransform: 'uppercase' })]),
        { brand: 'small', ...row({ gap: 6 }, [
          svgIcon(16, STORY_COLORS.goldBright, ['M3 17l6-6 4 4 8-9', 'M15 6h6v6'], { stroke: true }),
          row({ fontSize: 14, fontWeight: 800 }, [node('div', { color: COLORS.cream }, 'Tick'), node('div', { color: STORY_COLORS.goldBright }, 'Gains')]),
        ]) },
      ]),
      column({ flex: 1, justifyContent: 'center', gap, padding: '6px 0 12px' }, body),
      row({ justifyContent: 'space-between', paddingTop: 10, borderTop: `1px solid ${STORY_COLORS.border}` }, [
        row({ gap: 9 }, [face ? smallFace(data) : null, text(footLeft, { fontSize: 15, fontWeight: 800, color: STORY_COLORS.goldBright })]),
        text('tickgains.com', { fontSize: 13, fontWeight: 700, color: '#d8ccae' }),
      ]),
      data.usedHistory ? text('Includes history from before TickGains, from Wise Old Man', { fontSize: 10, color: COLORS.muted, marginTop: 8 }) : null,
    ].filter(Boolean),
  )
}

function monthBars(months) {
  const top = Math.max(...months.map((m) => m.xp), 1)
  return row({ alignItems: 'flex-end', gap: 6, width: 380, marginTop: 12 }, months.map((m) =>
    column({ flex: 1, gap: 4 }, [
      node('div', { display: 'flex', width: '100%', height: m.xp > 0 ? Math.max(Math.round((m.xp / top) * 92), 5) : 3, borderRadius: 4, backgroundColor: m.xp === top ? STORY_COLORS.goldBright : '#6a5a2c' }, []),
      text(m.label.slice(0, 1), { fontSize: 11, color: COLORS.muted }),
    ]),
  ))
}

// A hiscores picture held to a square of `box` pixels without being stretched (or the same space left empty when there is none).
const activityPicture = (icon, box) => row({ justifyContent: 'center', width: box, height: box, flexShrink: 0 }, [icon ? image(icon.uri, Math.round(box * icon.wide), Math.round(box * icon.tall)) : null])
const bigCount = (n) => {
  const value = n.toLocaleString('en-US')
  return bigText(value, value.length > 6 ? 66 : 100)
}
const gainText = (value, size) => node('div', { display: 'flex', fontSize: size, fontWeight: 800, color: COLORS.green }, value)

/** The boss and minigame lists: picture, name, score and what it gained. */
function activityList(rows, icons) {
  return column({ alignItems: 'stretch', width: 360, marginTop: 8 }, rows.map((r, i) =>
    row({ gap: 10, padding: '9px 2px', borderTop: `1px solid ${STORY_COLORS.border}`, fontSize: 14 }, [
      activityPicture(icons[i], 24),
      node('div', { display: 'flex', flex: 1, fontWeight: 700 }, r.label),
      node('div', { display: 'flex', fontWeight: 800, color: r.value.startsWith('+') ? COLORS.green : COLORS.cream }, r.value),
      r.change ? gainText(r.change, 12) : null,
    ]),
  ))
}

function clueTiles(tiles) {
  return row({ flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: 376, marginTop: 8 }, tiles.map((t) =>
    column({ width: 118, gap: 2, padding: '8px 4px', borderRadius: 14, border: `1px solid ${STORY_COLORS.border}`, backgroundColor: '#1c1710' }, [
      text(t.label, { fontSize: 11, fontWeight: 700, color: COLORS.muted, letterSpacing: '0.06em', textTransform: 'uppercase' }),
      text(t.value, { fontSize: 18, fontWeight: 800, color: t.value.startsWith('+') ? COLORS.green : STORY_COLORS.goldBright }),
      t.change ? gainText(t.change, 11) : null,
    ]),
  ))
}

// The start slide, as a picture: the player and the year as the story opens, with the year's headline numbers where the site has its button.
// The year card: the whole year on one picture, which is what gets shared first. Who it was and how much, the five skills that made it with the
// levels they climbed, and the one that was left alone.
const levelArrow = () => svgIcon(11, COLORS.muted, ['M4 12h15M13 6l6 6-6 6'], { stroke: true })
const levelJump = (s, size) =>
  s.levelEnd > s.levelStart
    ? row({ gap: 4 }, [
        text(String(s.levelStart), { fontSize: size, fontWeight: 700, color: COLORS.muted }),
        levelArrow(),
        text(String(s.levelEnd), { fontSize: size, fontWeight: 800, color: s.levelEnd >= 99 ? STORY_COLORS.goldBright : COLORS.cream }),
      ])
    : text(`Level ${s.levelEnd}`, { fontSize: size, fontWeight: 700, color: s.levelEnd >= 99 ? STORY_COLORS.goldBright : COLORS.muted })
const spacer = () => node('div', { display: 'flex', flex: 1 }, [])
const leftAloneXp = (s) => (s.xp > 0 ? `+${formatXp(s.xp)} XP` : 'Not one XP')
// The newest 99 cape of the year, or else what stands for the player's title.
const yearArt = (data) => cardArt(data.ninetyNines.length ? capeArt(capeFile(data.ninetyNines[data.ninetyNines.length - 1].skill)) : titleArt(data, capeFile))

// The year in big shining gold, as the story opens: the look every Wrapped card is built around.
const bigYear = (year, size) => text(String(year), { fontSize: size, fontWeight: 800, lineHeight: 0.95, letterSpacing: '-0.02em', color: 'transparent', backgroundImage: 'linear-gradient(100deg, #b98a2e 0%, #f0c976 30%, #fff1c4 48%, #f0c976 66%, #b98a2e 100%)', backgroundClip: 'text' })

async function storySummary(data) {
  const least = data.leastSkill
  const art = await yearArt(data)
  const icons = await Promise.all(data.skills.map((s) => pixelIconDataUri(s.skill, 96)))
  const leastIcon = least ? await pixelIconDataUri(least.skill, 96) : null
  // A worn theme colours the whole card, so the title only takes its own colour without one.
  const accent = (data.themed ? null : themeColours({ key: TITLE_LOOKS[data.persona.key] }))?.goldBright || STORY_COLORS.goldBright
  const most = Math.max(data.skills[0]?.xp || 0, 1)
  const heading = (value) => text(value, { alignSelf: 'flex-start', fontSize: 12, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.12em', textTransform: 'uppercase' })
  const made = [data.daily ? `${data.activeDays} days` : null, data.levelsGained > 0 ? `+${data.levelsGained} levels` : null, data.streak.days >= 2 ? `${data.streak.days} day streak` : null].filter(Boolean).join('  ·  ')
  return storyFrame(
    data,
    'summary',
    [
      column({}, [
        node('div', { display: 'flex', width: 62, height: 62, flexShrink: 0, borderRadius: 19, border: `2px solid ${STORY_COLORS.goldBright}`, overflow: 'hidden', boxShadow: '0 0 34px rgba(240,201,118,0.45)', marginBottom: 8 }, [data.photo ? image(data.photo, 58, 58) : pixelAvatar(data.username, 58)]),
        kicker(`${data.displayName}'s`, '0.18em'),
        bigYear(data.year, 112),
        text(data.fullYear ? 'The year in review' : 'The year so far', { fontSize: 13, fontWeight: 800, color: STORY_COLORS.goldBright, letterSpacing: '0.32em', textTransform: 'uppercase' }),
      ]),
      row({ alignSelf: 'stretch', justifyContent: 'space-between', padding: '10px 18px', borderRadius: 20, border: `2px solid ${STORY_COLORS.gold}`, backgroundColor: 'rgba(217,175,82,0.1)' }, [
        column({ alignItems: 'flex-start', gap: 3 }, [
          xpBig(`+${formatXp(data.totalXp)}`, 52),
          text(data.persona.title, { fontSize: 16, fontWeight: 800, color: accent }),
          text(made, { fontSize: 12, fontWeight: 700, color: COLORS.cream }),
          data.brag?.xp ? text(data.brag.xp, { fontSize: 11, fontWeight: 700, color: STORY_COLORS.goldBright }) : null,
        ]),
        art ? row({ justifyContent: 'center', width: 92, height: 88 }, [artTall(art, Math.round(Math.min(88, 92 / art.ratio)))]) : null,
      ]),
      column(
        { alignSelf: 'stretch', alignItems: 'stretch', gap: 7 },
        [
          heading('Top skills'),
          ...data.skills.map((s, i) =>
            column({ alignItems: 'stretch', gap: 3 }, [
              row({ gap: 10, height: 22 }, [
                row({ justifyContent: 'center', width: 24 }, [icons[i] ? image(icons[i], 21, 21) : null]),
                text(s.skill, { fontSize: 16, fontWeight: 800, color: COLORS.cream }),
                levelJump(s, 13),
                spacer(),
                text(`+${formatXp(s.xp)}`, { fontSize: 16, fontWeight: 800, color: COLORS.green }),
              ]),
              row({ marginLeft: 34, height: 4, borderRadius: 3, backgroundColor: STORY_COLORS.border }, [
                node('div', { display: 'flex', width: `${Math.max(Math.round((s.xp / most) * 100), 3)}%`, height: 4, borderRadius: 3, backgroundColor: STORY_COLORS.gold }, []),
              ]),
            ]),
          ),
        ],
      ),
      least
        ? row({ alignSelf: 'stretch', gap: 10, padding: '6px 14px', borderRadius: 14, border: `1px dashed ${STORY_COLORS.borderStrong}` }, [
            row({ justifyContent: 'center', width: 24 }, [leastIcon ? image(leastIcon, 20, 20) : null]),
            column({ alignItems: 'flex-start' }, [heading('Gathering dust'), text(`${least.skill}, level ${least.level}`, { fontSize: 14, fontWeight: 800, color: COLORS.cream })]),
            spacer(),
            text(leftAloneXp(least), { fontSize: 13, fontWeight: 700, color: COLORS.muted }),
          ])
        : null,
    ],
    { extras: [spark(70, 108, 6), spark(404, 150, 4), spark(44, 190, 4), spark(436, 232, 6)], footLeft: 'What was your year?', gap: data.tall ? 14 : 9, face: false },
  )
}

async function buildWrappedStoryTree(data, slide) {
  if (slide === 'summary') return storySummary(data)
  let body
  let extras = []

  if (slide === 'xp') {
    body = [
      await bigArt(LAMP_ART, 230, 90),
      kicker(data.fullYear ? 'You gained' : `You gained, since ${dayShort(data.from)}`),
      bigText(formatXp(data.totalXp), 108, COLORS.green),
      unit('XP'),
      lede(data.daily ? `on ${data.activeDays} days, about ${formatXp(data.xpPerActiveDay)} a day` : rangeText(data.from, data.to)),
      data.brag?.xp ? fun(data.brag.xp) : data.ninetyNineWorths >= 0.5 ? fun(`That is ${data.ninetyNineWorths} skills' worth of 99`) : null,
      monthBars(data.months),
      data.busiestMonth ? sub(`Biggest month: ${data.busiestMonth.label}, +${formatXp(data.busiestMonth.xp)} XP`) : null,
      data.busiestWeekday ? sub(`You trained most on ${data.busiestWeekday.weekday}s`) : null,
    ]
  } else if (slide === 'skill') {
    const top = data.skills[0]
    const rest = data.skills.slice(1, 5)
    const [icon, ...restIcons] = await Promise.all([pixelIconDataUri(top.skill, 144), ...rest.map((s) => pixelIconDataUri(s.skill, 48))])
    const item = await bigArt(skillArt(top.skill), 320, 196)
    body = [
      kicker('Your skill of the year'),
      item || (icon ? image(icon, 64, 64) : null),
      title(top.skill),
      xpBig(`+${formatXp(top.xp)}`, 62),
      lede(`${Math.round(top.share * 100)}% of your year${top.levelEnd > top.levelStart ? `, levels ${top.levelStart} to ${top.levelEnd}` : ''}`),
      rest.length
        ? column({ alignItems: 'stretch', width: 360, marginTop: 8 }, rest.map((s, i) =>
            row({ gap: 10, padding: '10px 2px', borderTop: `1px solid ${STORY_COLORS.border}`, fontSize: 14 }, [
              restIcons[i] ? image(restIcons[i], 22, 22) : null,
              node('div', { display: 'flex', flex: 1, fontWeight: 700 }, s.skill),
              node('div', { display: 'flex', fontWeight: 800, color: COLORS.green }, `+${formatXp(s.xp)}`),
            ]),
          ))
        : null,
    ]
  } else if (slide === 'day') {
    const d = data.bestDay
    const icon = d.skill ? await pixelIconDataUri(d.skill, 48) : null
    body = [
      await bigArt(skillArt(d.skill), 320, 204),
      kicker('Your biggest day'),
      title(dayLong(d.day), 32, COLORS.cream),
      bigText(`+${formatXp(d.xp)}`, 104, COLORS.green),
      unit('XP in one day'),
      d.skill ? column({ marginTop: 6 }, [pill([icon ? image(icon, 22, 22) : null, node('div', { display: 'flex' }, `${formatXp(d.skillXp)} of it in ${d.skill}`)])]) : null,
    ]
  } else if (slide === 'streak') {
    body = [
      kicker('Your longest streak'),
      campfireArt(200, true, fireFor(data.streak.days)),
      bigText(String(data.streak.days), 128),
      unit('days in a row'),
      lede(rangeText(data.streak.start, data.streak.end)),
      sub(`${data.activeDays} days trained out of ${data.trackedDays}`),
      data.streak.days >= 7 ? fun(data.streak.days >= 60 ? 'Rain or shine, you showed up.' : data.streak.days >= 30 ? 'A whole month without a day off.' : 'A full week without missing a day.') : null,
    ]
  } else if (slide === 'levels') {
    const items = (await Promise.all(data.skills.slice(0, 3).map((s) => (skillArt(s.skill) ? cardArt(skillArt(s.skill)) : null)))).filter(Boolean)
    body = [
      items.length ? row({ justifyContent: 'center', gap: 22, height: 128, marginBottom: 10 }, items.map((art) => image(art.uri, Math.round(Math.min(112, 120 * art.ratio)), Math.round(Math.min(120, 112 / art.ratio))))) : null,
      kicker('Levels gained'),
      bigText(`+${data.levelsGained}`, 120),
      row({ justifyContent: 'center', gap: 8, fontSize: 17, color: COLORS.cream }, [
        node('div', { display: 'flex' }, `Total level ${data.totalLevel.start}`),
        svgIcon(16, COLORS.muted, [ICON.right]),
        node('div', { display: 'flex', fontWeight: 800 }, String(data.totalLevel.end)),
      ]),
    ]
  } else if (slide === 'nines') {
    const nines = data.ninetyNines.slice(0, 12)
    const one = nines.length === 1
    const icons = await Promise.all(nines.map((n) => pixelIconDataUri(n.skill, one ? 144 : 64)))
    // Past eight there is no room for the capes above the list of names.
    const capes = nines.length <= 8 ? (await Promise.all(nines.slice(0, 5).map((n) => cardArt(capeArt(capeFile(n.skill)))))).filter(Boolean) : []
    const line = data.maxed ? 'Every skill at 99. Time to put the cape on.' : one ? 'Welcome to the club.' : nines.length <= 3 ? 'On a roll.' : nines.length <= 6 ? 'Absolutely unstoppable.' : 'A year people will talk about.'
    const glow = '0 0 36px rgba(245,209,118,0.55)'
    extras = confetti()
    body = [
      kicker(one ? 'Level 99' : 'Level 99, again and again'),
      one
        ? text('99', { fontSize: capes.length ? 132 : 176, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.03em', color: '#f5d176', textShadow: glow })
        : column({}, [
            text(String(data.ninetyNines.length), { fontSize: 86, fontWeight: 800, lineHeight: 1, color: STORY_COLORS.goldBright, textShadow: glow }),
            text('new 99s', { fontSize: 22, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.1em', textTransform: 'uppercase' }),
          ]),
      one ? (capes[0] ? artTall(capes[0], 214) : icons[0] ? image(icons[0], 64, 64) : null) : capes.length ? row({ justifyContent: 'center', alignItems: 'flex-end', gap: 8 }, capes.map((c) => artTall(c, 132))) : null,
      one ? title(nines[0].skill, 46) : null,
      one && nines[0].day ? lede(`Reached on ${dayLong(nines[0].day)}`) : null,
      one
        ? null
        : row({ flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: 388, marginTop: 6 }, nines.map((n, i) =>
            row({ width: 190, gap: 7, padding: '8px 9px', borderRadius: 14, border: `1px solid ${STORY_COLORS.gold}`, backgroundColor: '#2a2210' }, [
              icons[i] ? image(icons[i], 28, 28) : null,
              node('div', { display: 'flex', flex: 1, fontSize: 13, fontWeight: 800 }, n.skill),
              n.day ? node('div', { display: 'flex', flexShrink: 0, whiteSpace: 'nowrap', fontSize: 10, color: COLORS.muted }, dayShort(n.day)) : null,
            ]),
          )),
      fun(line, true),
    ]
  } else if (slide === 'milestones') {
    const moments = data.milestones.filter((m) => m.kind !== '99').slice(0, 6)
    const icons = await Promise.all(moments.map((m) => (m.skill ? pixelIconDataUri(m.skill, 64) : null)))
    extras = confetti()
    body = [
      kicker('Big moments'),
      title('Milestones unlocked'),
      column({ alignItems: 'stretch', gap: 8, width: 380, marginTop: 8 }, moments.map((m, i) => {
        const gold = m.kind === 'max' || m.kind === '200m'
        return row({ gap: 12, padding: '10px 14px', borderRadius: 14, border: `1px solid ${gold ? STORY_COLORS.gold : STORY_COLORS.borderStrong}`, backgroundColor: gold ? '#2a2210' : '#1c1710' }, [
          row({ justifyContent: 'center', width: 38, height: 38, borderRadius: 19, border: `1px solid ${STORY_COLORS.gold}`, backgroundColor: '#2a2210' }, [icons[i] ? image(icons[i], 26, 26) : star(22, STORY_COLORS.goldBright)]),
          node('div', { display: 'flex', flex: 1, fontSize: 15, fontWeight: 800 }, m.label),
          m.day ? node('div', { display: 'flex', fontSize: 12, color: COLORS.muted }, dayShort(m.day)) : null,
        ])
      })),
    ]
  } else if (slide === 'bosses') {
    const log = data.activities.bosses
    const icons = await Promise.all(log.rows.map((r) => activityIcon(r.name)))
    const boss = await bigArt(log.art, 400, 190)
    body = [
      boss,
      kicker('Your boss log'),
      boss ? bigText(log.headline.toLocaleString('en-US'), 66) : bigCount(log.headline),
      unit(log.unit),
      lede(log.line),
      log.note ? fun(log.note) : null,
      activityList(log.rows, icons),
    ]
  } else if (slide === 'extras') {
    const more = data.activities.extras
    const icons = await Promise.all(more.rows.map((r) => activityIcon(r.name)))
    body = [
      more.tiles.length ? await bigArt(CLUE_ART, 200, 120) : null,
      kicker(more.kicker),
      more.headline == null ? null : bigCount(more.headline),
      more.unit ? unit(more.unit) : null,
      more.note ? fun(more.note) : null,
      more.tiles.length ? clueTiles(more.tiles) : null,
      more.rows.length ? activityList(more.rows, icons) : null,
    ]
  } else {
    // The title as a card to collect: its art, its place in the set and, when it is uncommon, how uncommon.
    const art = await cardArt(titleArt(data, capeFile))
    const cluster = (await Promise.all(titleCluster(data).map((file) => cardArt(file)))).filter(Boolean)
    // Three over two, each as large as its cell takes.
    const cell = (a) => row({ justifyContent: 'center', width: 116, height: 98 }, [image(a.uri, Math.round(Math.min(108, 96 * a.ratio)), Math.round(Math.min(96, 108 / a.ratio)))])
    const showcase = cluster.length > 1
      ? [row({ flexWrap: 'wrap', justifyContent: 'center', width: 370 }, cluster.map(cell))]
      : art ? [art.ratio > 0.8 ? artWide(art, Math.min(190, Math.round(190 * art.ratio))) : artTall(art, 204)] : null
    const icons = await Promise.all(data.skills.slice(0, 3).map((s) => pixelIconDataUri(s.skill, 96)))
    body = [
      kicker(`${data.displayName}, you are`),
      column({ width: 420, gap: 9, marginTop: 4, padding: '14px 14px 18px', borderRadius: 28, border: `3px solid ${STORY_COLORS.goldBright}`, backgroundImage: 'linear-gradient(180deg, #2a2314 0%, #1c1710 100%)', boxShadow: '0 0 46px rgba(240,201,118,0.35)' }, [
        row({ justifyContent: 'space-between', alignSelf: 'stretch', padding: '0 6px' }, [
          text('Player title', { fontSize: 11, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.16em', textTransform: 'uppercase' }),
          text(`No. ${titleNumber(data.persona.key)} of ${Object.keys(TITLE_LOOKS).length}`, { fontSize: 11, fontWeight: 800, color: STORY_COLORS.goldBright, letterSpacing: '0.16em', textTransform: 'uppercase' }),
        ]),
        row({ justifyContent: 'center', alignSelf: 'stretch', height: 226, borderRadius: 18, border: `1px solid ${STORY_COLORS.borderStrong}`, backgroundImage: 'radial-gradient(circle at 50% 46%, #3a2e14 0%, #1d1810 62%, #0e0c09 100%)' }, showcase || icons.map((uri) => (uri ? image(uri, 72, 72) : null))),
        title(data.persona.title, 44),
        lede(data.persona.line),
        data.brag?.persona ? fun(data.brag.persona, false) : null,
        column({ marginTop: 4 }, [facts([['XP gained', `+${formatXp(data.totalXp)}`, COLORS.green], data.daily ? ['Days trained', String(data.activeDays)] : null, ['Levels', `+${data.levelsGained}`]])]),
      ]),
    ]
  }
  return storyFrame(data, slide, body, { extras: [await backdropFor(data, slide), ...extras] })
}

/** data: see services/wrapped.service.js (plus `photo`, a data URI, for an uploaded picture); slide: one of data.slides; `tall` draws it 9:16 -> PNG Buffer. */
export async function renderWrappedCardPng(data, slide = 'summary', { tall = false } = {}) {
  const themed = !!themeColours(data.theme)
  const tree = await buildWrappedStoryTree({ ...data, tall, themed }, slide)
  // Each slide has its own colour, except for a player wearing a theme: theirs goes on all of them.
  return renderPng(themed ? await wear(tree, data.theme) : dressLook(tree, lookFor(slide, data.persona.key)), tall ? STORY_TALL : STORY)
}

// --- Campfire card: today's fire for one skill, in the same story shape as a Wrapped slide ---------------------------------------------

// The fire at the size it has reached, the same drawing the page shows (utils/campfireArt.js), or the cold logs.
const campfireArt = (height, lit, stage) => ({
  type: 'svg',
  props: {
    width: Math.round((height * 100) / 110),
    height,
    viewBox: '0 0 100 110',
    children: (lit ? FIRE_ART[stage] || FIRE_ART.campfire : COLD_LOGS).map((p) => ({
      type: 'path',
      props: p.line ? { d: p.d, fill: 'none', stroke: p.line, strokeWidth: p.w, strokeLinecap: 'round' } : { d: p.d, fill: p.fill, ...(p.opacity ? { opacity: p.opacity } : {}) },
    })),
  },
})

export function campfireHeadline({ skill, xp, stage }) {
  if (!(xp > 0)) return `The ${skill} fire is waiting for its first log`
  if (stage.key === 'bonfire') return `The ${skill} fire became a bonfire`
  return stage.key === 'campfire' ? `The ${skill} campfire is burning` : `The ${skill} embers are glowing`
}

export const campfireLine = ({ xp, stage }) => (xp > 0 && stage.key === 'bonfire' ? 'I helped light a bonfire.' : 'I put logs on this fire.')

async function buildCampfireCardTree(data) {
  const icon = await pixelIconDataUri(data.skill, 96)
  const lit = data.xp > 0
  return node(
    'div',
    { width: STORY.width, height: STORY.height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '40px 36px', backgroundColor: '#0e0c09', backgroundImage: lit ? 'radial-gradient(circle at 50% 42%, #4a2c12 0%, #1d1710 48%, #0e0c09 100%)' : 'radial-gradient(circle at 50% 30%, #241f15 0%, #0e0c09 100%)', fontFamily: 'Plus Jakarta Sans', color: COLORS.cream },
    [
      column({ gap: 12 }, [
        text(`Campfires · ${dayShort(data.day)}`, { fontSize: 13, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.16em', textTransform: 'uppercase' }),
        title(campfireHeadline(data), 32),
      ]),
      column({ gap: 10 }, [campfireArt(data.you ? 180 : 230, lit, data.stage.key), icon ? image(icon, 48, 48) : null]),
      column({ gap: 4 }, [
        text(data.xp.toLocaleString('en-US'), { fontSize: 48, fontWeight: 800, lineHeight: 1.1 }),
        text(`XP from ${data.count.toLocaleString('en-US')} ${data.count === 1 ? 'player' : 'players'} in one day`, { fontSize: 16, color: COLORS.muted }),
      ]),
      data.you
        ? column({ alignSelf: 'stretch', gap: 6, padding: '18px 0', borderTop: `1px solid ${STORY_COLORS.borderStrong}`, borderBottom: `1px solid ${STORY_COLORS.borderStrong}` }, [
            text(`${data.you.displayName}'s logs on the fire`, { fontSize: 13, color: COLORS.muted }),
            text(`+${data.you.gain.toLocaleString('en-US')} XP`, { fontSize: 28, fontWeight: 800, color: COLORS.green }),
            text(campfireLine(data), { fontSize: 15 }),
          ])
        : node('div', { display: 'flex' }, []),
      text('tickgains.com', { fontSize: 15, fontWeight: 800, color: STORY_COLORS.goldBright }),
    ],
  )
}

/** getFireCard(...) (see services/campfires.service.js) -> PNG Buffer. */
export async function renderCampfireCardPng(data) {
  return renderPng(await buildCampfireCardTree(data), STORY)
}

// --- Campfire result card: how a finished day ended and who kept the fire -------------------------------------------------------------

async function buildCampfireResultTree(data) {
  const k = data.keeper
  const fires = [data, ...data.others]
  const icons = await Promise.all(fires.map((f) => pixelIconDataUri(f.skill, 64)))
  const [icon, ...otherIcons] = icons
  const share = k && data.xp > 0 ? Math.min((k.gain / data.xp) * 100, 100) : 0
  const brags = [data.streak > 1 ? `${data.streak} days running` : null, data.kept > 1 ? `Kept ${data.kept} fires that day` : null].filter(Boolean)
  const face = k
    ? node('div', { display: 'flex', boxSizing: 'border-box', width: 100, height: 100, flexShrink: 0, borderRadius: 50, border: '4px solid #f2a93b', backgroundColor: '#16130e', overflow: 'hidden', boxShadow: '0 0 44px rgba(242,150,50,0.7)' }, [data.photo ? image(data.photo, 92, 92) : pixelAvatar(k.username, 92)])
    : null
  const players = data.count.toLocaleString('en-US')
  const part = data.count === 1 ? `The only player on a ${formatXp(data.xp)} fire` : `${share < 1 ? 'Under 1%' : `${Math.round(share)}%`} of a ${formatXp(data.xp)} fire, the most of ${players} players`
  return node(
    'div',
    { width: STORY.width, height: STORY.height, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '26px 30px 20px', backgroundColor: '#0e0c09', backgroundImage: 'radial-gradient(circle at 50% 24%, #6a3812 0%, #2a1a0e 34%, #130f0b 62%, #0e0c09 100%)', fontFamily: 'Plus Jakarta Sans', color: COLORS.cream, position: 'relative' },
    [
      spark(88, 128, 5),
      spark(386, 112, 4),
      spark(62, 238, 3),
      spark(408, 214, 6),
      spark(132, 178, 3),
      column({ gap: 6 }, [
        text(`Campfires · ${dayLong(data.day)}`, { fontSize: 12, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.14em', textTransform: 'uppercase' }),
        title(data.biggest ? 'The biggest fire of the day' : `The ${data.skill} fire`, 24, COLORS.cream),
      ]),
      // The Firekeeper sits under the fire, never over it.
      column({ gap: 4 }, [campfireArt(face ? 136 : 200, true, data.stage.key), face]),
      column({ gap: 6 }, [
        pill([icon ? image(icon, 22, 22) : null, node('div', { display: 'flex' }, k ? `${data.skill} Firekeeper` : data.skill)], { border: '1px solid #b0702a', backgroundColor: 'rgba(242,150,50,0.14)', color: STORY_COLORS.goldBright }),
        k ? title(k.displayName, 44) : title(`${formatXp(data.xp)} XP`, 44),
        k ? xpBig(`+${formatXp(k.gain)}`, 46) : null,
        sub(k ? part : `From ${players} ${data.count === 1 ? 'player' : 'players'}`),
        brags.length ? row({ gap: 8, marginTop: 4 }, brags.map((b) => fun(b))) : null,
      ]),
      data.others.length
        ? column({ alignItems: 'stretch', alignSelf: 'stretch' }, [
            kicker(data.biggest ? 'Next biggest' : 'Biggest that day'),
            column({ alignItems: 'stretch', marginTop: 6 }, data.others.map((f, i) =>
              row({ gap: 10, padding: '7px 2px', borderTop: `1px solid ${STORY_COLORS.border}`, fontSize: 14 }, [
                otherIcons[i] ? image(otherIcons[i], 20, 20) : null,
                node('div', { display: 'flex', width: 112, fontWeight: 800 }, f.skill),
                node('div', { display: 'flex', flex: 1, color: COLORS.muted }, f.keeper?.displayName || ''),
                node('div', { display: 'flex', fontWeight: 800, color: COLORS.green }, `${formatXp(f.xp)} XP`),
              ]),
            )),
          ])
        : node('div', { display: 'flex' }, []),
      row({ justifyContent: 'space-between', alignSelf: 'stretch', paddingTop: 12, borderTop: `1px solid ${STORY_COLORS.borderStrong}` }, [
        text('Who keeps it tonight?', { fontSize: 15, fontWeight: 800, color: STORY_COLORS.goldBright }),
        text('tickgains.com/campfires', { fontSize: 13, fontWeight: 700, color: '#d8ccae' }),
      ]),
    ],
  )
}

/** getResult(...) (see services/campfires.service.js), plus `photo` (a data URI) for an uploaded picture -> PNG Buffer. */
export async function renderCampfireResultPng(data) {
  return renderPng(await buildCampfireResultTree(data), STORY)
}

// The landing page has no player in it, so its link preview is a wide card of its own.
function wrappedBackdrop(width, height, children) {
  return node(
    'div',
    {
      width,
      height,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: width > height ? '52px 64px 48px' : '64px 72px',
      backgroundColor: '#16130e',
      backgroundImage: 'radial-gradient(circle at 80% 20%, #3a2e14 0%, #1d1810 45%, #0e0c09 100%)',
      fontFamily: 'Plus Jakarta Sans',
      color: COLORS.cream,
    },
    children,
  )
}

function wrappedHeader(data) {
  return node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
    node('div', { display: 'flex', alignItems: 'center', gap: 12 }, [
      svgIcon(32, COLORS.gold, ['M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z']),
      node('div', { display: 'flex', fontSize: 24, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, `Wrapped ${data.year}`),
    ]),
    brandBadge(),
  ])
}

/** The picture a link to the Wrapped landing page unfurls into: the year, the promise and a taste of what is inside (example numbers, not anyone's). */
export async function renderWrappedPromoCardPng(year = new Date().getFullYear()) {
  const tile = (value, label, color) =>
    node('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '16px 26px', borderRadius: 18, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, width: 400 }, [
      node('div', { display: 'flex', fontSize: 44, fontWeight: 800, color }, value),
      node('div', { display: 'flex', fontSize: 22, color: COLORS.muted, fontWeight: 700 }, label),
    ])
  const tree = wrappedBackdrop(WIDTH, HEIGHT, [
    wrappedHeader({ year }),
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', flexDirection: 'column' }, [
        node('div', { display: 'flex', fontSize: 34, fontWeight: 700, color: COLORS.cream }, 'Your OSRS year, wrapped.'),
        node('div', { display: 'flex' }, [bigYear(year, 210)]),
        node('div', { display: 'flex', fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.32em', textTransform: 'uppercase', marginBottom: 6 }, 'The year in review'),
        node('div', { display: 'flex', fontSize: 26, color: COLORS.muted, marginTop: 8 }, 'XP, levels, streaks, 99s and your player type.'),
      ]),
      node('div', { display: 'flex', flexDirection: 'column', gap: 14 }, [tile('+8.5M', 'XP gained', COLORS.green), tile('99', 'Level up', COLORS.gold), tile('28 days', 'Longest streak', COLORS.gold)]),
    ]),
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', fontSize: 28, fontWeight: 800, color: COLORS.gold }, 'Type your name. See your year.'),
      node('div', { display: 'flex', fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com/wrapped'),
    ]),
  ])
  return renderPng(tree)
}

// The picture a link to a player's Wrapped unfurls into. Discord, X and Reddit show link previews wide, so the story's tall pictures get their
// middle cut out there: this says who it is, what they were and what they gained in that shape.
export async function renderWrappedLinkPng(data) {
  const face = (size) => node('div', { display: 'flex', width: size, height: size, flexShrink: 0, borderRadius: Math.round(size * 0.3), border: `3px solid ${COLORS.gold}`, overflow: 'hidden' }, [data.photo ? image(data.photo, size - 6, size - 6) : pixelAvatar(data.username, size - 6)])
  const least = data.leastSkill
  const art = await yearArt(data)
  const icons = await Promise.all(data.skills.map((s) => pixelIconDataUri(s.skill, 96)))
  const leastIcon = least ? await pixelIconDataUri(least.skill, 96) : null
  const made = [data.daily ? `${data.activeDays} days` : null, data.levelsGained > 0 ? `+${data.levelsGained} levels` : null, data.streak.days >= 2 ? `${data.streak.days} day streak` : null].filter(Boolean).join('  ·  ')
  const xp = `+${formatXp(data.totalXp)}`
  const line = (style, children) => node('div', { display: 'flex', boxSizing: 'border-box', alignItems: 'center', ...style }, children.filter(Boolean))
  const word = (value, style) => node('div', { display: 'flex', ...style }, value)
  const tree = wrappedBackdrop(WIDTH, HEIGHT, [
    wrappedHeader(data),
    line({ justifyContent: 'space-between', gap: 40 }, [
      node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 460 }, [
        line({ gap: 14 }, [face(62), word(`${data.displayName}'s`, { fontSize: 30, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.1em', textTransform: 'uppercase' })]),
        bigYear(data.year, 168),
        word(data.fullYear ? 'The year in review' : 'The year so far', { fontSize: 19, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.32em', textTransform: 'uppercase' }),
        line({ gap: 14, marginTop: 16 }, [
          word(xp, { fontSize: xp.length > 7 ? 70 : 80, fontWeight: 800, color: COLORS.green, lineHeight: 1 }),
          word('XP', { fontSize: 30, fontWeight: 700, color: COLORS.muted }),
          art ? line({ justifyContent: 'center', width: 70, height: 74 }, [artTall(art, Math.round(Math.min(74, 70 / art.ratio)))]) : null,
        ]),
        word(data.persona.title, { fontSize: 28, fontWeight: 800, color: COLORS.gold, marginTop: 6 }),
        word(made, { fontSize: 20, fontWeight: 700, color: '#d8ccae', marginTop: 4 }),
      ]),
      node('div', { display: 'flex', flexDirection: 'column', width: 580, gap: 13, padding: '24px 28px', borderRadius: 30, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}` }, [
        ...data.skills.map((s, i) =>
          line({ gap: 14, height: 42 }, [
            line({ justifyContent: 'center', width: 40 }, [icons[i] ? image(icons[i], 36, 36) : null]),
            word(s.skill, { fontSize: 29, fontWeight: 800, color: COLORS.cream }),
            line({ gap: 7 }, s.levelEnd > s.levelStart
              ? [word(String(s.levelStart), { fontSize: 23, fontWeight: 700, color: COLORS.muted }), svgIcon(18, COLORS.muted, ['M4 12h15M13 6l6 6-6 6'], { stroke: true }), word(String(s.levelEnd), { fontSize: 23, fontWeight: 800, color: s.levelEnd >= 99 ? COLORS.gold : COLORS.cream })]
              : [word(`Level ${s.levelEnd}`, { fontSize: 23, fontWeight: 700, color: COLORS.muted })]),
            node('div', { display: 'flex', flex: 1 }, []),
            word(`+${formatXp(s.xp)}`, { fontSize: 29, fontWeight: 800, color: COLORS.green }),
          ]),
        ),
        least
          ? line({ gap: 14, paddingTop: 14, borderTop: `1px solid ${COLORS.border}` }, [
              line({ justifyContent: 'center', width: 40 }, [leastIcon ? image(leastIcon, 30, 30) : null]),
              word(`Gathering dust: ${least.skill}`, { fontSize: 23, fontWeight: 800, color: COLORS.muted }),
              node('div', { display: 'flex', flex: 1 }, []),
              word(leftAloneXp(least), { fontSize: 23, fontWeight: 700, color: COLORS.muted }),
            ])
          : null,
      ].filter(Boolean)),
    ]),
    line({ justifyContent: 'space-between' }, [
      word('What was your year?', { fontSize: 28, fontWeight: 800, color: COLORS.gold }),
      word('tickgains.com/wrapped', { fontSize: 24, color: '#d8ccae', fontWeight: 700 }),
    ]),
  ])
  return renderPng(themeColours(data.theme) ? await wear(tree, data.theme) : dressLook(tree, lookFor('persona', data.persona.key)))
}

/** The picture a link to two players' years side by side unfurls into. a and b: as renderWrappedLinkPng takes. */
export async function renderWrappedVersusPng(a, b) {
  const side = (w, ahead) =>
    node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 450, padding: '26px 16px', borderRadius: 30, backgroundColor: COLORS.panel, border: `2px solid ${ahead ? COLORS.gold : COLORS.border}` }, [
      node('div', { display: 'flex', width: 104, height: 104, borderRadius: 32, border: `3px solid ${COLORS.gold}`, overflow: 'hidden' }, [w.photo ? image(w.photo, 98, 98) : pixelAvatar(w.username, 98)]),
      node('div', { display: 'flex', fontSize: 40, fontWeight: 800, color: COLORS.cream, marginTop: 14 }, w.displayName),
      node('div', { display: 'flex', fontSize: 28, fontWeight: 800, color: COLORS.gold, marginTop: 2 }, w.persona.title),
      node('div', { display: 'flex', fontSize: 92, fontWeight: 800, color: COLORS.green, lineHeight: 1, marginTop: 14 }, `+${formatXp(w.totalXp)}`),
      node('div', { display: 'flex', fontSize: 22, fontWeight: 800, color: COLORS.muted, letterSpacing: '0.1em' }, 'XP GAINED'),
    ])
  const tree = wrappedBackdrop(WIDTH, HEIGHT, [
    wrappedHeader(a),
    node('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
      side(a, a.totalXp > b.totalXp),
      node('div', { display: 'flex', fontSize: 60, fontWeight: 800, color: COLORS.muted }, 'VS'),
      side(b, b.totalXp > a.totalXp),
    ]),
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', fontSize: 28, fontWeight: 800, color: COLORS.gold }, `Who had the bigger ${a.year}?`),
      node('div', { display: 'flex', fontSize: 24, color: '#d8ccae', fontWeight: 700 }, 'tickgains.com/wrapped'),
    ]),
  ])
  return renderPng(tree)
}

// Two accounts that grew along the same curve (services/twin.service.js): both faces, how closely they match, the two lines laid on top of each
// other (the twin's moved by its lag so the likeness shows) and a few facts, so the picture says something before anyone opens the link.
// d.photos is [a, b]: each player's own uploaded picture, or null for the generated face.
const possessive = (name) => (/s$/i.test(name) ? `${name}'` : `${name}'s`)

// Two lines for a tall picture: split at a sentence end, else at the space nearest the middle.
function splitHeadline(text) {
  const sentence = text.match(/^(.+?[.!?])\s+(.+)$/)
  if (sentence) return [sentence[1], sentence[2]]
  const words = text.split(' ')
  if (words.length < 3) return [text]
  let best = 1
  let gap = Infinity
  for (let i = 1; i < words.length; i++) {
    const g = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (g < gap) ((gap = g), (best = i))
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

// What a twin picture says, for every kind of match: how they are related, the big percentage and what it measures, the headline and the pool it was picked from.
function twinFacts(d, firstPerson = true) {
  const kind = ['skill', 'evil', 'future'].includes(d.kind) ? d.kind : 'xp'
  const byCurve = kind === 'xp' || kind === 'future'
  const lonely = byCurve && d.match.score < 45
  const thin = byCurve && !lonely && d.confidence?.level === 'thin'
  const pct = Math.round(byCurve ? d.match.score : d.likeness ?? 0)
  // How the two are related, in words: the match type, or the closeness band. A thin match says so rather than claim a twin.
  const label = lonely ? 'No close twin yet' : thin ? 'Early guess' : kind === 'xp' ? d.match.tier.label : { skill: 'Skill twins', evil: 'Evil twins', future: 'Future self' }[kind]
  const fromStats = d.basis === 'stats'
  const caption = byCurve && !fromStats ? 'match' : 'alike'
  const headline = twinHeadline(d, { firstPerson })
  const pool = d.kindPool ?? d.match.pool
  const poolLine = d.asked ? 'Two accounts, one comparison' : fromStats ? `Matched on current stats · ${pool.toLocaleString('en-US')} tracked players` : thin ? `Early guess from limited history · ${pool.toLocaleString('en-US')} tracked players` : `Closest match among ${pool.toLocaleString('en-US')} tracked players`
  return { kind, byCurve, lonely, thin, pct, label, caption, headline, lines: splitHeadline(headline), poolLine, archA: d.style?.a?.archetype?.label || null, archB: d.style?.b?.archetype?.label || null }
}

// The big score on a twin picture: a disc ringed half in each player's colour, the percentage inside, and a soft glow so it is the first thing the eye lands on.
function twinDisc(D, pct, caption, pctSize, capSize) {
  const r = D / 2 - 7
  const c = D / 2
  const arc = (sweep, color) => ({ type: 'path', props: { d: `M ${c} ${c - r} A ${r} ${r} 0 0 ${sweep} ${c} ${c + r}`, fill: 'none', stroke: color, strokeWidth: 8, strokeLinecap: 'round' } })
  return node('div', { display: 'flex', position: 'relative', width: D, height: D, borderRadius: D, boxShadow: '0 0 70px rgba(245,209,118,0.28)', backgroundColor: 'rgba(22,19,14,0.85)' }, [
    { type: 'svg', props: { width: D, height: D, viewBox: `0 0 ${D} ${D}`, children: [arc(0, COLORS.gold), arc(1, COLORS.green)] } },
    node('div', { display: 'flex', position: 'absolute', left: 0, top: 0, width: D, height: D, alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }, [
      node('div', { display: 'flex', fontSize: pctSize, fontWeight: 800, color: COLORS.cream, lineHeight: 1 }, `${pct}%`),
      node('div', { display: 'flex', fontSize: capSize, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.16em', textTransform: 'uppercase', marginTop: 4 }, caption),
    ]),
  ])
}

// The relationship ("Long-lost twins") as a pill under the score.
const twinPill = (text, size) => node('div', { display: 'flex', padding: `${Math.round(size * 0.3)}px ${Math.round(size * 0.8)}px`, borderRadius: 999, border: `2px solid ${COLORS.gold}`, backgroundColor: 'rgba(245,209,118,0.12)', fontSize: size, fontWeight: 800, color: COLORS.gold, whiteSpace: 'nowrap' }, text)

// The call to action as plain text (no button): the question in cream and the address in gold, side by side or stacked.
const twinCta = (size, stacked = false) =>
  node('div', { display: 'flex', flexDirection: stacked ? 'column' : 'row', alignItems: 'center', gap: stacked ? Math.round(size * 0.25) : Math.round(size * 0.7) }, [
    node('div', { display: 'flex', fontSize: size, fontWeight: 800, color: COLORS.cream, whiteSpace: 'nowrap' }, "Who's your OSRS twin?"),
    node('div', { display: 'flex', fontSize: Math.round(size * 0.85), fontWeight: 800, color: COLORS.gold, whiteSpace: 'nowrap' }, 'tickgains.com/twin'),
  ])

// The simple pictures, for feeds (square) and Stories (tall): a headline, both faces either side of the score, and the button to find yours.
async function renderTwinSimplePng(d, shape, firstPerson) {
  const f = twinFacts(d, firstPerson)
  const story = shape === 'story'
  const W = 1080
  const H = story ? 1920 : 1080
  const [photoA, photoB] = d.photos || []
  const face = story ? 160 : 176
  const who = (name, username, photo, color, arch) =>
    node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', width: story ? 900 : 300, flexShrink: 0 }, [
      node('div', { display: 'flex', width: face, height: face, borderRadius: Math.round(face * 0.28), overflow: 'hidden', border: `6px solid ${color}`, boxShadow: `0 0 40px ${color}55`, boxSizing: 'border-box', flexShrink: 0 }, [photo ? image(photo, face - 12, face - 12) : pixelAvatar(username, face - 12)]),
      node('div', { display: 'flex', fontSize: story ? 62 : clip(name, 12).length > 9 ? 40 : 48, fontWeight: 800, color, lineHeight: 1.1, marginTop: 16, whiteSpace: 'nowrap' }, clip(name, 12)),
      arch ? node('div', { display: 'flex', fontSize: story ? 32 : 26, fontWeight: 700, color: COLORS.muted, marginTop: 6, textAlign: 'center' }, arch) : null,
    ])
  const disc = twinDisc(story ? 300 : 280, f.pct, f.caption, story ? 104 : 96, story ? 28 : 26)
  const center = node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }, [disc, twinPill(f.label, story ? 36 : 30)])
  const top = node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
    node('div', { display: 'flex', fontSize: story ? 34 : 26, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'OSRS account twin'),
    brandBadge(),
  ])
  const headline = node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: story ? 78 : 62, fontWeight: 800, color: COLORS.cream, lineHeight: 1.08, textAlign: 'center' }, f.lines.map((t) => node('div', { display: 'flex' }, t)))
  const names = story
    ? node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }, [who(d.player.displayName, d.player.username, photoA, COLORS.gold, f.archA), center, who(d.twin.displayName, d.twin.username, photoB, COLORS.green, f.archB)])
    : node('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [who(d.player.displayName, d.player.username, photoA, COLORS.gold, f.archA), center, who(d.twin.displayName, d.twin.username, photoB, COLORS.green, f.archB)])
  const cta = node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, marginTop: story ? 30 : 0 }, [
    node('div', { display: 'flex', fontSize: story ? 28 : 24, fontWeight: 700, color: COLORS.muted, textAlign: 'center' }, f.poolLine),
    twinCta(story ? 44 : 34, story),
  ])
  // A Story keeps clear of the app's own buttons at the top and the bottom.
  const body = story ? node('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, padding: '90px 0 110px' }, [top, headline, names, cta]) : null
  const tree = story ? wrappedBackdrop(W, H, [body]) : wrappedBackdrop(W, H, [top, headline, names, cta])
  return renderPng(tree, { width: W, height: H, out: W })
}

/** Where two accounts are most alike and most different, as short lines for a picture: { alike: [..], different: [..] } (at most two each). */
function twinHighlights(d) {
  const a = clip(d.player.displayName, 10)
  const b = clip(d.twin.displayName, 10)
  const alike = []
  if (d.first99?.a && d.first99.a === d.first99.b) alike.push(`Both got their first 99 in ${d.first99.a}`)
  if (d.style?.a?.archetype && d.style.a.archetype.key === d.style?.b?.archetype?.key) alike.push(`Both are ${d.style.a.archetype.label}`)
  if (d.alike?.skill) alike.push(`Both lean on ${d.alike.skill}`)
  const closest = (d.rows || []).reduce((best, r) => (!best || Math.abs(r.lag) < Math.abs(best.lag) ? r : best), null)
  if (closest) alike.push(Math.abs(closest.lag) <= 1 ? `Both hit ${closest.label} the same day` : `Both hit ${closest.label} within ${spanWords(closest.lag)}`)
  const different = []
  const sides = [d.split?.a && { who: a, ...d.split.a }, d.split?.b && { who: b, ...d.split.b }].filter(Boolean).sort((x, y) => y.diff - x.diff)
  for (const sd of sides) different.push(`${sd.who} +${formatXp(sd.diff)} in ${sd.skill}`)
  if (different.length < 2 && d.style?.a?.archetype && d.style?.b?.archetype && d.style.a.archetype.key !== d.style.b.archetype.key) different.push(`${d.style.a.archetype.label} vs ${d.style.b.archetype.label}`)
  if (different.length < 2 && d.first99?.a && d.first99?.b && d.first99.a !== d.first99.b) different.push(`First 99s: ${d.first99.a} vs ${d.first99.b}`)
  return { alike: alike.slice(0, 2), different: different.slice(0, 2) }
}

/**
 * Two accounts that grew along the same curve (services/twin.service.js). The default is the wide picture a link unfurls into, built to make someone want
 * their own: a headline for the moment, both faces either side of one big glowing score with how the two are related, one thing that unites them and one
 * that divides them, and a gold button to find yours. shape 'square' and 'story' are the simpler ones for feeds and Stories.
 * d.photos is [a, b]: each player's own uploaded picture, or null for the generated face. firstPerson (the default) words it as the player's own find.
 */
export async function renderTwinPng(d, { shape = 'wide', firstPerson = true } = {}) {
  if (shape === 'square' || shape === 'story') return renderTwinSimplePng(d, shape, firstPerson)
  const f = twinFacts(d, firstPerson)
  const [photoA, photoB] = d.photos || []
  const hi = twinHighlights(d)

  // One account: a face, its name and its personality.
  const who = (name, username, photo, color, arch) =>
    node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 340, flexShrink: 0 }, [
      node('div', { display: 'flex', width: 120, height: 120, borderRadius: 30, overflow: 'hidden', border: `4px solid ${color}`, boxShadow: `0 0 36px ${color}55`, boxSizing: 'border-box', flexShrink: 0 }, [photo ? image(photo, 112, 112) : pixelAvatar(username, 112)]),
      node('div', { display: 'flex', fontSize: clip(name, 14).length > 10 ? 30 : 36, fontWeight: 800, color, lineHeight: 1.1, marginTop: 12, whiteSpace: 'nowrap' }, clip(name, 14)),
      arch ? node('div', { display: 'flex', fontSize: 20, fontWeight: 700, color: COLORS.muted, marginTop: 4 }, arch) : null,
    ])

  // One thing that unites the two and one that divides them, each with a coloured bar down its side.
  const panel = (title, color, text) =>
    node('div', { display: 'flex', width: 520, flexShrink: 0 }, [
      node('div', { display: 'flex', width: 5, borderRadius: 3, backgroundColor: color, marginRight: 16 }),
      node('div', { display: 'flex', flexDirection: 'column' }, [
        node('div', { display: 'flex', fontSize: 16, fontWeight: 800, color, letterSpacing: '0.14em', textTransform: 'uppercase' }, title),
        node('div', { display: 'flex', fontSize: 26, fontWeight: 700, color: COLORS.cream, marginTop: 6 }, clip(text, 38)),
      ]),
    ])

  const size = f.headline.length <= 28 ? 50 : f.headline.length <= 38 ? 44 : 38
  const tree = wrappedBackdrop(WIDTH, HEIGHT, [
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', fontSize: 20, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, 'OSRS account twin'),
      brandBadge(),
    ]),
    node('div', { display: 'flex', justifyContent: 'center', fontSize: size, fontWeight: 800, color: COLORS.cream, lineHeight: 1.05, textAlign: 'center' }, f.headline),
    node('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
      who(d.player.displayName, d.player.username, photoA, COLORS.gold, f.archA),
      node('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: 300, flexShrink: 0 }, [twinDisc(176, f.pct, f.caption, 66, 16), twinPill(f.label, 20)]),
      who(d.twin.displayName, d.twin.username, photoB, COLORS.green, f.archB),
    ]),
    node('div', { display: 'flex', justifyContent: 'space-between' }, [panel('What unites us', COLORS.green, hi.alike[0] || 'Not much, and that is the fun of it'), panel('What divides us', '#e7a08e', hi.different[0] || 'Almost nothing')]),
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', fontSize: 18, fontWeight: 700, color: COLORS.muted, maxWidth: 460 }, f.poolLine),
      twinCta(24),
    ]),
  ])
  return renderPng(tree)
}

// --- Page cards: the preview picture of a guide, method or calculator page ---------------------------------------------

/**
 * One wide card for a page of the site (see utils/pageCards.js for what goes in it):
 * { kicker, title, subtitle?, skill? (its icon), chips?: [{ skill, label }], tiles?: [{ label, value, tone? }], footer }.
 */
export async function renderPageCardPng(spec) {
  const icon = spec.skill ? await skillIconDataUri(spec.skill) : null
  const chips = (spec.chips || []).slice(0, 12)
  const chipIcons = await Promise.all(chips.map((c) => (c.skill ? skillIconDataUri(c.skill) : null)))
  const title = clip(spec.title, 70)
  const toneColor = (t) => (t === 'gain' ? COLORS.green : t === 'cost' ? '#e58a7c' : t === 'gold' ? COLORS.gold : COLORS.cream)
  const tile = (t) =>
    node('div', { display: 'flex', flexDirection: 'column', padding: '14px 22px', borderRadius: 18, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, flexShrink: 0 }, [
      node('div', { display: 'flex', fontSize: 20, fontWeight: 700, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }, t.label),
      node('div', { display: 'flex', fontSize: 40, fontWeight: 800, color: toneColor(t.tone), marginTop: 4, whiteSpace: 'nowrap' }, t.value),
    ])
  const tree = wrappedBackdrop(WIDTH, HEIGHT, [
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
      node('div', { display: 'flex', fontSize: 22, fontWeight: 800, color: COLORS.gold, letterSpacing: '0.14em', textTransform: 'uppercase' }, spec.kicker),
      brandBadge(),
    ]),
    node('div', { display: 'flex', alignItems: 'center', gap: 32 }, [
      icon ? image(icon, 112, 112) : null,
      node('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1 }, [
        node('div', { display: 'flex', fontSize: title.length > 40 ? 52 : title.length > 26 ? 64 : 80, fontWeight: 800, color: COLORS.cream, lineHeight: 1.05 }, title),
        spec.subtitle ? node('div', { display: 'flex', fontSize: 30, fontWeight: 700, color: COLORS.gold, marginTop: 10 }, clip(spec.subtitle, 80)) : null,
      ].filter(Boolean)),
    ].filter(Boolean)),
    chips.length
      ? node(
          'div',
          { display: 'flex', flexWrap: 'wrap', gap: 10 },
          [
            ...chips.map((c, i) =>
              node('div', { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, backgroundColor: COLORS.panel, border: `1px solid ${COLORS.border}`, fontSize: 24, fontWeight: 700 }, [
                chipIcons[i] ? image(chipIcons[i], 28, 28) : null,
                node('div', { display: 'flex' }, c.label),
              ].filter(Boolean)),
            ),
            spec.more > 0 ? node('div', { display: 'flex', alignItems: 'center', fontSize: 22, color: COLORS.muted, padding: '6px 8px' }, `+${spec.more} more`) : null,
          ].filter(Boolean),
        )
      : null,
    node('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
      node('div', { display: 'flex', gap: 14 }, (spec.tiles || []).slice(0, 4).map(tile)),
      node('div', { display: 'flex', fontSize: 24, color: '#d8ccae', fontWeight: 700, flexShrink: 0, marginLeft: 24, whiteSpace: 'nowrap' }, spec.footer || 'tickgains.com'),
    ]),
  ].filter(Boolean))
  return renderPng(tree)
}
