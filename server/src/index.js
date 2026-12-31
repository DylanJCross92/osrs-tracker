import { breadcrumbList } from './utils/breadcrumbs.js'
import { adminPlayersRouter } from './routes/adminPlayers.routes.js'
import 'dotenv/config'
import path from 'node:path'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import compression from 'compression'
import { precompressedAssets } from './utils/precompressed.js'
import cors from 'cors'
import { playersRouter } from './routes/players.routes.js'
import { cardsRouter } from './routes/cards.routes.js'
import { subscribersRouter } from './routes/subscribers.routes.js'
import { recordsRouter } from './routes/records.routes.js'
import { topGainerRouter } from './routes/topGainer.routes.js'
import { feedbackRouter } from './routes/feedback.routes.js'
import { authRouter } from './routes/auth.routes.js'
import { claimsRouter } from './routes/claims.routes.js'
import { notificationsRouter } from './routes/notifications.routes.js'
import { challengesRouter } from './routes/challenges.routes.js'
import { wantedMode } from './routes/cards.routes.js'
import { parsePlanLink, planLinkText } from './utils/planLink.js'
import { followsRouter } from './routes/follows.routes.js'
import { friendsRouter } from './routes/friends.routes.js'
import { campfiresRouter } from './routes/campfires.routes.js'
import { profilePagesRouter } from './routes/profilePages.routes.js'
import { goalsRouter } from './routes/goals.routes.js'
import { plansRouter } from './routes/plans.routes.js'
import { clansRouter } from './routes/clans.routes.js'
import { getClanSeo, getInviteCardData, listClansForSitemap } from './services/clans.service.js'
import { clanWrappedYear, getClanWrapped } from './services/clanWrapped.service.js'
import { clanWrappedLine } from './utils/clanWrapped.js'
import { describeInvite } from './utils/clans.js'
import { statsRouter } from './routes/stats.routes.js'
import { geRouter } from './routes/ge.routes.js'
import { getItemIndex, getItemPage, listItemsForSitemap } from './services/ge.service.js'
import { itemFigures, priceTime } from './utils/itemSeo.js'
import { pickMovers } from './utils/ge.js'
import { getPublicShare } from './services/sharedPlans.service.js'
import { pool } from './db.js'
import { buildAssetFallback, publishBuildAssets } from './utils/buildAssets.js'
import { currentSweep, startScheduler } from './jobs/sync.js'
import { startCompetitionJob } from './jobs/competitions.js'
import { startBingoJob } from './jobs/bingo.js'
import { startClanImportJob } from './jobs/clanImport.js'
import { startClanDiscordJob } from './jobs/clanDiscord.js'
import { startClanActivityJob } from './jobs/clanActivity.js'
import { getCompetitionShareData } from './services/competitions.service.js'
import { getBingo } from './services/bingo.service.js'
import { startEventsPurgeJob } from './jobs/purgeEvents.js'
import { startWrappedStandingsJob } from './jobs/wrappedStandings.js'
import { startTwinCurvesJob } from './jobs/twinCurves.js'
import { twinRouter } from './routes/twin.routes.js'
import { getTwin } from './services/twin.service.js'
import { startClaimReminderJob } from './jobs/claimReminders.js'
import { startClaimNudgeJob } from './jobs/claimNudges.js'
import { startGePricesJob } from './jobs/gePrices.js'
import { getPlayerList, getPlayerByUsername, getLatestSnapshot, resumeWomImports, stopWomImports } from './services/players.service.js'
import { getWeeklyCardData, getFrozenCard, normalizePeriod } from './services/cards.service.js'
import { getDiscover, getDiscoverCurrent, getHardcoreBoard } from './services/discover.service.js'
import { discoverCard, discoverFeed, discoverHero, discoverRank, discoverSkill, discoverTop, partBody, slimDiscover, slimWithTop } from './utils/discoverParts.js'
import { getWrappedHighlights } from './services/wrappedHighlights.service.js'
import { getActivityBoard, listActivityBoards } from './services/leaderboard.service.js'
import { SKILL_NAMES } from './services/osrsHiscores.service.js'
import { getPlayerRecords } from './services/records.service.js'
import { getTopGainerStats } from './services/topGainers.service.js'
import { topGainerHeadline } from './utils/topGainers.js'
import { getGoal } from './services/goals.service.js'
import { getLevel99Card } from './services/level99.service.js'
import { getMilestoneCard } from './services/milestoneCard.service.js'
import { milestoneText } from './utils/milestoneShare.js'
import { getWrapped, seasonYear, wantedYear } from './services/wrapped.service.js'
import { getHome } from './services/home.service.js'
import { backfillAllMilestones } from './services/milestones.service.js'
import { formatXp } from './services/cardImage.service.js'
import { injectCardMeta, escapeHtml } from './utils/cardMeta.js'
import { questPageBody, questSkillBody, questXpBody, questListBody } from './utils/questPagesHtml.js'
import { isKnownRoute } from './utils/knownRoutes.js'
import { rateLimit } from './utils/rateLimit.js'
import { imagesRouter } from './routes/images.routes.js'
import { runeliteRouter } from './routes/runelite.routes.js'
import { discordRouter } from './routes/discord.routes.js'
import { calculatorCard, goalCard, methodCard, methodHubCard, planGuideCard, resolutionsCard, resolutionsPersonalCard } from './utils/pageCards.js'
import { renderPageCardPng } from './services/cardImage.service.js'
import { createLoadWatch } from './utils/loadWatch.js'
import { processRole, runsJobs, runsWeb } from './utils/role.js'
import { warmDailyXp } from './services/stats.service.js'
import { startWorkerStatePublisher } from './services/workerState.service.js'
import { wornThemeOf } from './services/wornThemes.service.js'

const app = express()
// Behind Render's proxy. For the visitor's own address use utils/clientIp.js, since Cloudflare is in front of that.
app.set('trust proxy', 1)

// First in line, so a request's whole time is counted: slow requests, freezes and busy spells are written to the log (see utils/loadWatch.js).
const loadWatch = createLoadWatch({ alsoRunning: () => (currentSweep() ? `${currentSweep()} sweep` : '') })
app.use(loadWatch.middleware)

// Pages that are only for the signed-in person (or the owner) are never listed by search engines, even for a link that is shared. Their HTML also says
// so in a tag, but a header is read before the page is, and covers every way the page is answered.
app.use(['/account', '/admin'], (req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow')
  next()
})

// Every text response leaves the server compressed (brotli or gzip), so outgoing bandwidth never depends on a proxy doing it for us.
app.use(compression())
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    // The sign-in cookie must travel with requests from the dev server (another port). In production the app and the
    // API share one origin, so this changes nothing there.
    credentials: true,
  }),
)
// The Discord bot reads its request as raw bytes (Discord signs them), so it comes before the JSON reader.
app.use('/api/discord', discordRouter)

// Bigger than the default so saved plans can be synced; every endpoint still validates what it accepts.
app.use(express.json({ limit: '700kb' }))

app.use('/api/players', playersRouter)
app.use('/api', cardsRouter)
app.use('/api', twinRouter)
app.use('/api', recordsRouter)
app.use('/api', topGainerRouter)
app.use('/api', feedbackRouter)
app.use('/api/newsletter', subscribersRouter)
app.use('/api/auth', authRouter)
app.use('/api', claimsRouter)
app.use('/api', adminPlayersRouter)
app.use('/api', notificationsRouter)
app.use('/api', challengesRouter)
app.use('/api', followsRouter)
app.use('/api', friendsRouter)
app.use('/api', campfiresRouter)
app.use('/api', profilePagesRouter)
app.use('/api', goalsRouter)
app.use('/api', plansRouter)
app.use('/api', clansRouter)
app.use('/api', statsRouter)
app.use('/api', geRouter)
app.use('/api', imagesRouter)
app.use('/api', runeliteRouter)
app.get('/api/home', async (req, res, next) => {
  try {
    res.json(await getHome())
  } catch (err) {
    next(err)
  }
})
// The leaderboard's bosses and clues: which activities there are, or (?name=Zulrah) everyone's score in one.
app.get('/api/leaderboard/activities', async (req, res, next) => {
  try {
    const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 80) : ''
    res.json(name ? await getActivityBoard(name) : await listActivityBoards())
  } catch (err) {
    next(err)
  }
})
app.get('/api/discover', async (req, res, next) => {
  try {
    // ?world=hardcore is the Hardcore Worlds leaderboard (tracked characters only).
    if (req.query.world === 'hardcore') return res.json(await getHardcoreBoard())
    // The pages ask for parts (utils/discoverParts.js): ?slim=1, ?part=hero, ?part=feed or ?skill=Mining. Without any it is everything, which pages
    // opened before the parts existed still expect.
    const full = await getDiscoverCurrent()
    const { skill, part, slim, rank } = req.query
    // ?rank=Name: where that player stands in their best skill.
    if (rank !== undefined) return res.json(discoverRank(full, String(rank).slice(0, 12)))
    // ?part=card&name=Name: that player's rank card at the top of Discover.
    if (part === 'card') return res.json(discoverCard(full, String(req.query.name || '').slice(0, 12)))
    if (skill !== undefined && !SKILL_NAMES.includes(skill)) return res.status(400).json({ error: 'Unknown skill.' })
    const { json, etag } = skill
      ? partBody(full, `skill:${skill}`, (f) => discoverSkill(f, skill))
      : part === 'top'
        ? partBody(full, 'top', discoverTop)
        : part === 'feed'
        ? partBody(full, 'feed', discoverFeed)
        : part === 'hero'
          ? partBody(full, 'hero', discoverHero)
          : slim
            ? req.query.top
              ? partBody(full, 'slim-top', slimWithTop)
              : partBody(full, 'slim', slimDiscover)
            : partBody(full, 'all', (f) => f)
    res.set('ETag', etag).type('application/json').send(json)
  } catch (err) {
    next(err)
  }
})

// Behind "See more 99s": the newest 99s of everyone, newest first.
app.get('/api/discover/nines', async (req, res, next) => {
  try {
    res.json({ nines: (await getDiscover()).nineFeed || [] })
  } catch (err) {
    next(err)
  }
})

// The standout Wrappeds of the year, for Discover.
app.get('/api/discover/wrapped', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'public, max-age=900').json(await getWrappedHighlights())
  } catch (err) {
    next(err)
  }
})

const PERIOD_ADJ = { day: 'Daily', week: 'Weekly', month: 'Monthly' }
const PERIOD_PHRASE = { day: 'today', week: 'this week', month: 'in the last 30 days' }
const PERIOD_PHRASE_PAST = { day: 'that day', week: 'that week', month: 'over 30 days' }

const SITE_URL = process.env.SITE_URL || 'https://tickgains.com'

// Calculator page text, written next to the frontend bundle at build time (see vite.config.js). Empty in local
// dev, where there is no dist/ yet.
let calculators = []
try {
  calculators = JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist/calculators.json'), 'utf-8'))
} catch {
  calculators = []
}
// Goal pages such as /calculators/agility/1-to-99 (computed at build time, see vite.config.js).
let goalPages = []
try {
  goalPages = JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist/calculator-goals.json'), 'utf-8'))
} catch {
  goalPages = []
}
const goalPagesBySkill = new Map()
for (const g of goalPages) {
  if (!goalPagesBySkill.has(g.slug)) goalPagesBySkill.set(g.slug, [])
  goalPagesBySkill.get(g.slug).push(g)
}
const goalPageByPath = new Map(goalPages.map((g) => [g.path, g]))
// Plan guide pages (/plans/max-cape) and the XP table (/osrs-xp-table), also computed at build time (see vite.config.js).
const readBuilt = (name, fallback) => {
  try {
    return JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), `../../dist/${name}`), 'utf-8'))
  } catch {
    return fallback
  }
}
// The day the pages computed at build time were last built: when their numbers last could have changed.
const builtOn = (() => {
  try {
    return statSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist/calculator-goals.json')).mtime.toISOString().slice(0, 10)
  } catch {
    return undefined
  }
})()
const planGuides = readBuilt('plan-guides.json', [])
const planGuideByPath = new Map(planGuides.map((g) => [g.path, g]))
const xpTable = readBuilt('xp-table.json', null)
// Ranking pages (/rankings/fastest-99s): every skill compared on one question, also computed at build time.
const rankingPages = readBuilt('ranking-pages.json', [])
const rankingByPath = new Map(rankingPages.map((r) => [r.path, r]))
// Method comparison pages (/vs/motherlode-mine-vs-crashed-stars), also computed at build time.
const comparisonPages = readBuilt('comparison-pages.json', [])
const comparisonByPath = new Map(comparisonPages.map((c) => [c.path, c]))
// Training method pages (/methods/woodcutting/teak-trees), grouped by skill for the hub pages.
const methodPages = readBuilt('method-pages.json', [])
const methodPageByPath = new Map(methodPages.map((m) => [m.path, m]))
const methodHubs = (() => {
  const bySkill = new Map()
  for (const m of methodPages) {
    if (!bySkill.has(m.skillSlug)) bySkill.set(m.skillSlug, { skill: m.skill, slug: m.skillSlug, path: `/methods/${m.skillSlug}`, hasCalc: m.hasCalc, methods: [] })
    bySkill.get(m.skillSlug).methods.push(m)
  }
  for (const h of bySkill.values()) h.methods.sort((a, b) => a.minLevel - b.minLevel)
  return [...bySkill.values()]
})()
const methodHubBySlug = new Map(methodHubs.map((h) => [h.slug, h]))
const methodExtras = readBuilt('method-extras.json', { picks: {}, collections: [], rateNote: '' })
// The AFK guides and the money makers page (/afk, /afk/fishing, /money-making), written at build time too.
const trainingLists = readBuilt('training-lists.json', [])
const trainingListByPath = new Map(trainingLists.map((l) => [l.path, l]))
// Which AFK page covers a skill, for the link from that skill's method pages.
const afkListBySkill = new Map(trainingLists.flatMap((l) => (l.skillSlugs || []).map((slug) => [slug, l])))
const afkLink = (skillSlug) => {
  const list = afkListBySkill.get(skillSlug)
  return list ? `<a href="${list.path}">${escapeHtml(list.h1)}</a> · ` : ''
}
// Skill guide maps (/guides/farming), written at build time too.
const wrappedFaq = readBuilt('wrapped-faq.json', [])
const wrappedAlternatives = readBuilt('wrapped-alternatives.json', null)
// The OSRS bingo maker page (/osrs-bingo), written at build time from src/data/osrsBingo.js.
const osrsBingo = readBuilt('osrs-bingo.json', null)
// The RuneLite plugin page (/runelite), written at build time from src/data/runelitePlugin.js.
const runelitePlugin = readBuilt('runelite-plugin.json', null)
// The clan import page (/wise-old-man-clan-import), written at build time from src/data/clanImport.js.
const clanImportPage = readBuilt('clan-import.json', null)
// The clan Wrapped front door (/clan-wrapped), written at build time from src/data/clanWrappedPage.js.
const clanWrappedPage = readBuilt('clan-wrapped-page.json', null)
// Both are written with `{year}` where the Wrapped season's year goes.
const fillYear = (value, year) => JSON.parse(JSON.stringify(value).replaceAll('{year}', String(year)))
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
// Each calculator's opening answer and tables, by skill, written at build time.
const skillSummaries = readBuilt('calculator-summaries.json', {})
const guidePages = readBuilt('guide-pages.json', [])
const guidePageBySlug = new Map(guidePages.map((g) => [g.slug, g]))
// The quest pages (/quests/dragon-slayer-ii, /quests/xp/mining, /quests/xp, /quests/all), written at build time from the planner's own quest data.
const questContent = readBuilt('quest-pages.json', null)
const questPageBySlug = new Map((questContent?.pages || []).map((p) => [p.slug, p]))
const questHubBySlug = new Map((questContent?.hubs || []).map((h) => [h.slug, h]))
// A link to the quests that give XP in a skill (calculator and training method pages), when there is such a page.
const questXpLink = (slug, skill, lead = '', tail = '') => (questHubBySlug.has(slug) ? `${lead}<a href="/quests/xp/${slug}">Quests that give ${escapeHtml(skill)} XP</a>${tail}` : '')
// What is known about each Grand Exchange item beyond its price (uses, sources, related items), written at build time: lower case name -> page facts.
const itemPages = readBuilt('item-pages.json', {})

// A redirect to a page's proper address keeps what followed the "?", so a link's utm_source survives it.
const keepQuery = (req, to) => to + (req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '')

// Generated from the live player list rather than a static file, so newly
// tracked (or removed) players show up without a redeploy.
app.get('/sitemap.xml', async (req, res) => {
  let players = []
  let clans = []
  let items = { slugs: [], updatedAt: null }
  try {
    players = await getPlayerList()
  } catch (err) {
    console.error('Failed to build sitemap.xml', err)
  }
  try {
    clans = await listClansForSitemap()
  } catch (err) {
    console.error('Failed to list clans for sitemap.xml', err)
  }
  try {
    items = await listItemsForSitemap()
  } catch (err) {
    console.error('Failed to list items for sitemap.xml', err)
  }

  // Every public, indexable page with how often it changes and how important it is. Player pages carry the date
  // of their latest snapshot as lastmod. Share cards and parameterised planner links are left out on purpose.
  const today = new Date().toISOString().slice(0, 10)
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const entries = [
    { path: '/', changefreq: 'daily', priority: '1.0', lastmod: today },
    { path: '/discover', changefreq: 'hourly', priority: '0.9', lastmod: today },
    { path: '/leaderboard', changefreq: 'hourly', priority: '0.9', lastmod: today },
    { path: '/campfires', changefreq: 'hourly', priority: '0.8', lastmod: today },
    { path: '/compare', changefreq: 'weekly', priority: '0.6', lastmod: builtOn },
    { path: '/planner', changefreq: 'weekly', priority: '0.9', lastmod: builtOn },
    { path: '/clans', changefreq: 'daily', priority: '0.7', lastmod: today },
    { path: '/items', changefreq: 'hourly', priority: '0.8', lastmod: today },
    { path: '/calculators', changefreq: 'weekly', priority: '0.9', lastmod: builtOn },
    ...calculators.map((c) => ({ path: `/calculators/${c.slug}`, changefreq: 'weekly', priority: '0.8', lastmod: builtOn })),
    ...goalPages.map((g) => ({ path: g.path, changefreq: 'monthly', priority: g.from === 1 && g.to === 99 ? '0.8' : '0.7', lastmod: builtOn })),
    ...(xpTable ? [{ path: xpTable.path, changefreq: 'monthly', priority: '0.8', lastmod: builtOn }] : []),
    ...(planGuides.length ? [{ path: '/plans', changefreq: 'monthly', priority: '0.8', lastmod: builtOn }] : []),
    ...planGuides.map((g) => ({ path: g.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn })),
    ...rankingPages.map((r) => ({ path: r.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn })),
    ...(comparisonPages.length ? [{ path: '/vs', changefreq: 'monthly', priority: '0.7', lastmod: builtOn }] : []),
    ...comparisonPages.map((c) => ({ path: c.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn })),
    ...(methodPages.length ? [{ path: '/methods', changefreq: 'monthly', priority: '0.8', lastmod: builtOn }] : []),
    ...methodHubs.map((h) => ({ path: h.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn })),
    ...methodPages.map((m) => ({ path: m.path, changefreq: 'monthly', priority: '0.6', lastmod: builtOn })),
    ...trainingLists.map((l) => ({ path: l.path, changefreq: 'monthly', priority: '0.8', lastmod: builtOn })),
    ...(guidePages.length ? [{ path: '/guides', changefreq: 'monthly', priority: '0.7', lastmod: builtOn }] : []),
    ...(guidePages.length ? [{ path: '/guides/all', changefreq: 'monthly', priority: '0.6', lastmod: builtOn }] : []),
    ...guidePages.map((g) => ({ path: g.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn })),
    ...players.map((p) => ({
      path: `/player/${encodeURIComponent(p.username)}`,
      changefreq: 'daily',
      priority: '0.6',
      lastmod: p.latest?.capturedAt ? new Date(p.latest.capturedAt).toISOString().slice(0, 10) : undefined,
    })),
    ...clans.map((c) => ({ path: `/clans/${encodeURIComponent(c.slug)}`, changefreq: 'weekly', priority: '0.5', lastmod: c.lastmod })),
    // The Grand Exchange pages (about 4,500 items, well under the 50,000 a sitemap file may list).
    ...items.slugs.map((slug) => ({ path: `/items/${slug}`, changefreq: 'daily', priority: '0.4', lastmod: items.updatedAt ? items.updatedAt.slice(0, 10) : undefined })),
    { path: '/wrapped', changefreq: 'weekly', priority: '0.8', lastmod: builtOn },
    { path: '/resolutions', changefreq: 'weekly', priority: '0.8', lastmod: builtOn },
    { path: '/twin', changefreq: 'monthly', priority: '0.6', lastmod: builtOn },
    ...(wrappedAlternatives ? [{ path: wrappedAlternatives.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn }] : []),
    ...(osrsBingo ? [{ path: osrsBingo.path, changefreq: 'monthly', priority: '0.8', lastmod: builtOn }] : []),
    ...(runelitePlugin ? [{ path: runelitePlugin.path, changefreq: 'weekly', priority: '0.7', lastmod: builtOn }] : []),
    ...(clanImportPage ? [{ path: clanImportPage.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn }] : []),
    ...(clanWrappedPage ? [{ path: clanWrappedPage.path, changefreq: 'monthly', priority: '0.7', lastmod: builtOn }] : []),
    { path: '/about', changefreq: 'monthly', priority: '0.3' },
    { path: '/quests', changefreq: 'monthly', priority: '0.5' },
    ...(questContent
      ? [
          { path: '/quests/all', changefreq: 'monthly', priority: '0.7', lastmod: builtOn },
          { path: '/quests/xp', changefreq: 'monthly', priority: '0.7', lastmod: builtOn },
          ...questContent.hubs.map((h) => ({ path: h.path, changefreq: 'monthly', priority: '0.6', lastmod: builtOn })),
          ...questContent.pages.map((p) => ({ path: p.path, changefreq: 'monthly', priority: '0.6', lastmod: builtOn })),
        ]
      : []),
    { path: '/release-notes', changefreq: 'weekly', priority: '0.3' },
    { path: '/contact', changefreq: 'monthly', priority: '0.3' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.2' },
    { path: '/terms', changefreq: 'yearly', priority: '0.2' },
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map(
      (e) =>
        `  <url><loc>${esc(SITE_URL + e.path)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}<changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
    )
    .join('\n')}\n</urlset>\n`

  res.set('Cache-Control', 'public, max-age=3600')
  res.type('application/xml').send(xml)
})

// The preview pictures of the guide, method and calculator pages (what Discord, X and search results show), drawn from the same build-time data the
// pages are made from. The address carries the build date, so a new deploy gets a new picture.
const pageCardLimiter = rateLimit({ windowMs: 60_000, max: 120 })
const pageCardImage = (build) => async (req, res, next) => {
  try {
    const spec = build(req.params, req.query)
    if (!spec) return res.status(404).end()
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=86400')
    res.send(await renderPageCardPng(spec))
  } catch (err) {
    next(err)
  }
}
const lower = (v) => String(v || '').toLowerCase()
app.get('/api/og/plans/:slug.png', pageCardLimiter, pageCardImage(({ slug }) => { const g = planGuideByPath.get(`/plans/${lower(slug)}`); return g ? planGuideCard(g) : null }))
app.get('/api/og/methods/:skill/:id.png', pageCardLimiter, pageCardImage(({ skill, id }) => { const m = methodPageByPath.get(`/methods/${lower(skill)}/${lower(id)}`); return m ? methodCard(m) : null }))
app.get('/api/og/methods/:skill.png', pageCardLimiter, pageCardImage(({ skill }) => { const h = methodHubBySlug.get(lower(skill)); return h ? methodHubCard(h) : null }))
app.get('/api/og/calculators/:slug/:goal.png', pageCardLimiter, pageCardImage(({ slug, goal }) => { const g = goalPageByPath.get(`/calculators/${lower(slug)}/${lower(goal)}`); return g ? goalCard(g) : null }))
app.get('/api/og/calculators/:slug.png', pageCardLimiter, pageCardImage(({ slug }) => {
  const calc = calculators.find((c) => c.slug === lower(slug))
  return calc ? calculatorCard(calc, goalPageByPath.get(`/calculators/${calc.slug}/1-to-99`)) : null
}))
// New year's resolutions are for next year from November on, this year before that (the same rule as the page).
const resolutionsYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 10 ? 1 : 0) }
app.get('/api/og/resolutions.png', pageCardLimiter, pageCardImage(() => resolutionsCard(resolutionsYear())))
// One person's goals, from the page's own link (what the Discord bot shows under /resolutions).
app.get('/api/og/resolutions-me.png', pageCardLimiter, pageCardImage((_params, q) => resolutionsPersonalCard({ u: String(q.u || ''), r: String(q.r || '').slice(0, 400), year: resolutionsYear() })))
const pageCardUrl = (kind) => `${SITE_URL}/api/og/${kind}.png?v=${builtOn || '0'}`

// In production this one service also serves the built frontend (`npm run
// build` at the repo root outputs to ../dist from here), no separate static
// host or CORS setup needed. In local dev there's no dist/ yet, since the
// frontend runs through Vite's own dev server instead; both middlewares
// below just no-op until it exists.
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const distPath = path.join(__dirname, '../../dist')
const distExists = existsSync(distPath)

if (distExists) {
  const indexHtmlTemplate = readFileSync(path.join(distPath, 'index.html'), 'utf-8')

  // What a crawler reads on a profile before the app loads: a heading, the headline numbers and the skills the player is best at.
  const playerBodyHtml = (player, latest, weekly, hw) => {
    const name = escapeHtml(player.displayName)
    const parts = [`<h1>${name}, ${hw ? 'OSRS Hardcore Worlds ' : 'OSRS '}player profile</h1>`]
    if (latest) {
      const skills = Object.entries(latest.skills || {}).filter(([n, v]) => n !== 'Overall' && v && v.level)
      const n99 = skills.filter(([, v]) => v.level >= 99).length
      const best = [...skills].sort((a, b) => b[1].xp - a[1].xp).slice(0, 5)
      const lines = [`${name} has a total level of ${latest.overallLevel.toLocaleString('en-US')} and ${formatXp(latest.overallXp)} total XP${latest.overallRank > 0 ? `, ranked #${latest.overallRank.toLocaleString('en-US')} on the hiscores` : ''}.`]
      if (n99) lines.push(`${n99} skill${n99 === 1 ? ' is' : 's are'} at level 99.`)
      if (weekly?.xpGained > 0) lines.push(`${name} gained ${formatXp(weekly.xpGained)} XP over the last week.`)
      parts.push(`<p>${lines.join(' ')}</p>`)
      if (best.length) {
        parts.push(`<h2>Skills with the most XP</h2><ul>${best.map(([n, v]) => `<li>${escapeHtml(n)}: level ${v.level}, ${formatXp(v.xp)} XP</li>`).join('')}</ul>`)
      }
    }
    parts.push(`<p>TickGains saves ${name}'s public hiscores every hour while they are active, so you can see XP gains, records, goals and level-ups over time.</p>`)
    parts.push(`<nav><a href="/compare/${encodeURIComponent(player.username)}">Compare ${name} with another player</a> <a href="/planner">Account Planner</a> <a href="/calculators">Skill calculators</a> <a href="/leaderboard">Leaderboards</a></nav>`)
    return `<main>${parts.join('')}</main>`
  }

  // Share-card pages need their og:image/title/description baked into the
  // actual HTML bytes, served before any JS runs, link-unfurling bots
  // (Discord, Twitter, iMessage, Slack) only ever do a plain GET and read
  // the markup as-is, so setPageMeta()'s client-side DOM updates are
  // invisible to them. These two routes are the only place that happens;
  // everything else still resolves through the plain SPA fallback below.
  // A plain profile link needs the same treatment, Discord/Twitter/iMessage
  // unfurl whatever's shared, not just the dedicated card pages, so this is
  // what makes pasting someone's tickgains.com/player/X link show their
  // name, level, and recent gains instead of the generic site description.
  app.get('/player/:username', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      // Not tracked yet: the app looks the name up and starts tracking it, but until there is a profile this address is not for search results.
      if (!player) {
        return res.send(
          injectCardMeta(indexHtmlTemplate, {
            title: `${String(req.params.username).slice(0, 40)} | OSRS Player Profile | TickGains`,
            description: 'Look up this Old School RuneScape player on TickGains: XP gains, levels and hiscores history.',
            imageUrl: `${SITE_URL}/og-default.png`,
            pageUrl: `${SITE_URL}/player/${encodeURIComponent(req.params.username)}`,
            noindex: true,
          }),
        )
      }
      // A Hardcore Worlds character is its own page (?world=hardcore) with its own card and title.
      const hw = player.mode === 'hardcore'
      const worldQuery = hw ? '?world=hardcore' : ''

      // One canonical URL per player: /player/dylanz297 and /player/Dylanz297
      // must not be two indexable pages, so any other casing redirects.
      if (req.params.username !== player.username) {
        return res.redirect(301, `/player/${encodeURIComponent(player.username)}${req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''}`)
      }

      const [latest, weekly] = await Promise.all([
        getLatestSnapshot(player.id),
        getWeeklyCardData(player.id, 'Overall').catch(() => null),
      ])

      const pageUrl = `${SITE_URL}/player/${encodeURIComponent(player.username)}${worldQuery}`
      // The preview picture is drawn per player (see services/profileCard.service.js). The ?v= changes with every new
      // snapshot, picture and theme, so Discord and X fetch a fresh one instead of showing an old copy.
      const theme = latest ? await wornThemeOf(player.id) : null
      const version = latest ? `${new Date(latest.capturedAt).getTime()}${theme ? `-${theme.key.replace(':', '-')}` : ''}` : ''
      const imageUrl = latest
        ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/card/profile/image.png?v=${version}${hw ? '&mode=hardcore' : ''}`
        : `${SITE_URL}/og-default.png`

      let description = `Explore ${player.displayName}'s Old School RuneScape stats, XP history, achievements, and progression on TickGains.`
      if (latest) {
        const top = Object.entries(latest.skills || {}).sort((x, y) => y[1].level - x[1].level || y[1].xp - x[1].xp)[0]
        const parts = [`Total level ${latest.overallLevel.toLocaleString('en-US')}`, `${formatXp(latest.overallXp)} XP`]
        if (latest.overallRank > 0) parts.push(`rank #${latest.overallRank.toLocaleString('en-US')}`)
        description = `${parts.join(' · ')}.`
        if (weekly?.xpGained > 0) description += ` +${formatXp(weekly.xpGained)} XP this week.`
        if (top) description += ` Highest skill: ${top[0]} ${top[1].level}.`
        description += ` See ${player.displayName}'s XP history, records and goals on TickGains.`
      }

      res.send(
        injectCardMeta(indexHtmlTemplate, {
          // No level or other changing number in the title: analytics groups page views by title, so one profile must always have the same one.
          title: `${player.displayName} | OSRS ${hw ? 'Hardcore Worlds ' : ''}Player Profile | TickGains`,
          description,
          imageUrl,
          pageUrl,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'ProfilePage',
            mainEntity: { '@type': 'Person', name: player.displayName, url: pageUrl, description },
          },
          bodyHtml: playerBodyHtml(player, latest, weekly, hw),
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A player's year in review. The SPA draws the story; this gives the link its preview (the summary picture). The same page for every year, noindex.
  app.get('/player/:username/wrapped', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const year = wantedYear(req.query.year)
      const wrapped = await getWrapped(player, year).catch(() => null)
      const hw = player.mode === 'hardcore' ? '&mode=hardcore' : ''
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}/wrapped`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${player.displayName}'s ${year} Wrapped | TickGains`,
          description: wrapped
            ? `${player.displayName} gained ${formatXp(wrapped.totalXp)} XP in ${year}${wrapped.daily ? `, on ${wrapped.activeDays} days,` : ''} and is ${wrapped.persona.title}. See your own year in review on TickGains.`
            : `Your Old School RuneScape year in review: XP, levels, streaks and your skill of the year, on TickGains.`,
          imageUrl: wrapped ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/wrapped/image.png?year=${year}${hw}&shape=wide` : `${SITE_URL}/og-default.png`,
          pageUrl: `${base}?year=${year}${hw}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A challenge link ("can you beat this year?") and, with a second name, two years side by side. The SPA draws the page; this gives the link its preview.
  app.get('/wrapped/vs/:a/:b?', async (req, res, next) => {
    try {
      const [first, second] = await Promise.all([getPlayerByUsername(req.params.a), req.params.b ? getPlayerByUsername(req.params.b) : null])
      if (!first) return res.sendFile(path.join(distPath, 'index.html'))
      const year = wantedYear(req.query.year)
      const [a, b] = await Promise.all([getWrapped(first, year).catch(() => null), second ? getWrapped(second, year).catch(() => null) : null])
      const name = (p) => encodeURIComponent(p.username)
      let image = '/og-default.png'
      if (a && b) image = `/api/players/${name(first)}/wrapped/vs/${name(second)}/image.png?year=${year}`
      else if (a) image = `/api/players/${name(first)}/wrapped/image.png?year=${year}&shape=wide`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: second ? `${first.displayName} vs ${second.displayName}: ${year} OSRS Wrapped | TickGains` : `Can you beat ${first.displayName}'s ${year}? | TickGains`,
          description: second
            ? `Two Old School RuneScape years side by side: XP, levels, streaks and more. See who had the bigger ${year}.`
            : `${a ? `${first.displayName} gained ${formatXp(a.totalXp)} XP in ${year} and is ${a.persona.title}. ` : ''}Type your name and put your year next to theirs.`,
          imageUrl: `${SITE_URL}${image}`,
          pageUrl: `${SITE_URL}/wrapped/vs/${[first, second].filter(Boolean).map(name).join('/')}?year=${year}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // /twin is the finder; /twin/<name> is that player's account twin (?with=<name> a chosen pair). The SPA draws the page; this gives the link its preview.
  app.get('/twin/:username?', async (req, res, next) => {
    try {
      const first = req.params.username ? await getPlayerByUsername(req.params.username) : null
      if (req.params.username && !first) return res.sendFile(path.join(distPath, 'index.html'))
      const data = first ? await getTwin(first, { withName: String(req.query.with || '').slice(0, 30), kind: String(req.query.kind || '') }).catch(() => null) : null
      const ok = data?.status === 'ok'
      const asked = ok && req.query.with ? `?with=${encodeURIComponent(data.twin.username)}` : ''
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: ok
            ? `${first.displayName} and ${data.twin.displayName}: OSRS account twins | TickGains`
            : first
              ? `Find ${first.displayName}'s OSRS account twin | TickGains`
              : 'OSRS Account Twin: whose XP curve matches yours? | TickGains',
          description: ok
            ? `${first.displayName} and ${data.twin.displayName} are ${data.match.tier.label.toLowerCase()}: ${Math.round(data.match.score)}% of their total XP curves overlap. Find your own account twin.`
            : 'Find the Old School RuneScape account that grew along the same curve as yours, how far behind or ahead they are, and what they did next. Free.',
          imageUrl: ok ? `${SITE_URL}/api/players/${encodeURIComponent(first.username)}/twin/image.png${asked}` : `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/twin${first ? `/${encodeURIComponent(first.username)}${asked}` : ''}`,
          noindex: !!first,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A shared personal record. The SPA sends the visitor on to the profile's Records tab; this only gives link
  // previews (Discord, X, iMessage) the record's own title and image. Pages for single records are noindex.
  app.get('/player/:username/records/:key?', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username)
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const key = req.params.key || ''
      const { records } = await getPlayerRecords(player)
      const record = records.find((r) => r.key === key && !r.locked) || null
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}`
      const pageUrl = record ? `${base}/records/${encodeURIComponent(record.key)}` : `${base}?tab=records`
      const title = record
        ? `${player.displayName}'s record: ${record.headline} | TickGains`
        : `${player.displayName}'s OSRS Personal Records | TickGains`
      const description = record
        ? `${player.displayName} set a personal record in Old School RuneScape: ${record.headline}. Think you can beat it? Track your own records on TickGains.`
        : `${player.displayName}'s biggest days, longest streaks and best skill sessions in Old School RuneScape, tracked on TickGains.`
      const imageUrl = record
        ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/records/${encodeURIComponent(record.key)}/image.png`
        : `${SITE_URL}/og-default.png`
      res.send(injectCardMeta(indexHtmlTemplate, { title, description, imageUrl, pageUrl, noindex: true }))
    } catch (err) {
      next(err)
    }
  })

  // A shared "days as top gainer" count. The SPA sends the visitor on to the profile; this gives the link its preview card.
  app.get('/player/:username/top-gainer', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username)
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const stats = await getTopGainerStats(player)
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}`
      const title = stats.days ? `${player.displayName}: ${topGainerHeadline(stats)} | TickGains` : `${player.displayName} on TickGains`
      const description = stats.days
        ? `${player.displayName} has had the most XP gained of any tracked Old School RuneScape player on ${stats.days} ${stats.days === 1 ? 'day' : 'days'}. Think you can top it? Track your own XP on TickGains.`
        : `${player.displayName}'s Old School RuneScape XP history, records and goals on TickGains.`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title,
          description,
          imageUrl: stats.days ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/top-gainer/image.png` : `${SITE_URL}/og-default.png`,
          pageUrl: `${base}/top-gainer`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A shared goal. The SPA sends the visitor on to the profile's Goals tab; this gives the link its preview card.
  app.get('/player/:username/goals/:id', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username)
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const goal = await getGoal(player.id, Number(req.params.id))
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}`
      const title = goal ? `${player.displayName}'s goal: ${goal.title} | TickGains` : `${player.displayName}'s goals | TickGains`
      const description = goal
        ? goal.reached
          ? `${player.displayName} reached their goal of ${goal.title} in Old School RuneScape. Follow their progress on TickGains.`
          : `${player.displayName} is ${goal.percent}% of the way to ${goal.title} in Old School RuneScape. Follow their progress on TickGains.`
        : `${player.displayName}'s Old School RuneScape goals on TickGains.`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title,
          description,
          imageUrl: goal ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/goals/${goal.id}/image.png` : `${SITE_URL}/og-default.png`,
          pageUrl: goal ? `${base}/goals/${goal.id}` : `${base}?tab=goals`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A shared level 99. The SPA sends the visitor on to the profile; this gives the link its congratulations card.
  app.get('/player/:username/level-99/:skill', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const card = await getLevel99Card(player, req.params.skill)
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}`
      const world = wantedMode(req) === 'hardcore' ? 'world=hardcore' : ''
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: card ? `${player.displayName} reached level 99 ${card.skill} | TickGains` : `${player.displayName} | TickGains`,
          description: card ? `${player.displayName} just reached level 99 ${card.skill} in Old School RuneScape. Follow their progress on TickGains.` : `${player.displayName}'s Old School RuneScape profile on TickGains.`,
          imageUrl: card ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/card/level99/image.png?skill=${encodeURIComponent(card.skill)}${world ? `&${world}` : ''}` : `${SITE_URL}/og-default.png`,
          pageUrl: card ? `${base}/level-99/${encodeURIComponent(card.skill)}${world ? `?${world}` : ''}` : base,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // Any other shared milestone (200M XP, a big total level, 1B total XP). The same idea as the level 99 link.
  app.get('/player/:username/milestone/:key', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const card = await getMilestoneCard(player, req.params.key)
      const base = `${SITE_URL}/player/${encodeURIComponent(player.username)}`
      const sentence = card ? milestoneText(card).sentence : ''
      const world = wantedMode(req) === 'hardcore' ? 'world=hardcore' : ''
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: card ? `${player.displayName} ${sentence} | TickGains` : `${player.displayName} | TickGains`,
          description: card ? `${player.displayName} ${sentence} in Old School RuneScape. Follow their progress on TickGains.` : `${player.displayName}'s Old School RuneScape profile on TickGains.`,
          imageUrl: card ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/card/milestone/image.png?key=${card.slug}${world ? `&${world}` : ''}` : `${SITE_URL}/og-default.png`,
          pageUrl: card ? `${base}/milestone/${card.slug}${world ? `?${world}` : ''}` : base,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A shared plan. The SPA draws the page; this gives the link its preview card. Plans are user content, so noindex.
  app.get('/plan/:slug', async (req, res, next) => {
    try {
      const share = await getPublicShare(req.params.slug).catch(() => null)
      if (!share) return res.sendFile(path.join(distPath, 'index.html'))
      const s = share.summary || {}
      const hours = s.totalHours == null ? null : s.totalHours >= 100 ? `${Math.round(s.totalHours).toLocaleString('en-US')} hours` : `${parseFloat(s.totalHours.toFixed(1))} hours`
      const skills = (s.goals || []).length || share.plan.goals.length
      const by = share.rsn ? ` by ${share.rsn}` : ''
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${share.name}${by} | TickGains training plan`,
          description: `An Old School RuneScape training plan${by}: ${skills} skill goal${skills === 1 ? '' : 's'}${hours ? `, about ${hours} of training` : ''}${s.days != null ? ` (${s.days.toLocaleString('en-US')} days at ${share.plan.hoursPerDay} h/day)` : ''}. Open it, or use it as a starting point for your own plan on TickGains.`,
          imageUrl: `${SITE_URL}/api/plans/public/${share.slug}/card.png?v=${new Date(share.updatedAt).getTime()}`,
          pageUrl: `${SITE_URL}/plan/${share.slug}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A challenge link ("beat my week"). The SPA sends the visitor on to Compare; this gives the link its preview.
  // Challenge pages are noindex, they exist to be sent to a friend.
  app.get('/challenge/:username', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const weekly = await getWeeklyCardData(player.id, 'Overall', 'week').catch(() => null)
      const name = player.displayName
      const gained = weekly?.xpGained > 0
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${name} challenges you | TickGains`,
          description: gained
            ? `${name} gained ${formatXp(weekly.xpGained)} XP in Old School RuneScape this week. Think you can beat it? Compare your week head to head on TickGains, no sign-up needed.`
            : `${name} is challenging you in Old School RuneScape. Compare your stats head to head on TickGains, no sign-up needed.`,
          imageUrl: weekly ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/challenge/image.png${player.mode === 'hardcore' ? '?mode=hardcore' : ''}` : `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/challenge/${encodeURIComponent(player.username)}${player.mode === 'hardcore' ? '?world=hardcore' : ''}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // An invite link from a claimed player ("add me on TickGains"). The SPA sends the visitor on to Compare; this gives the link its preview.
  // Invite pages are noindex, they exist to be sent to a friend.
  app.get('/invite/:username', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))
      const weekly = await getWeeklyCardData(player.id, 'Overall', 'week').catch(() => null)
      const name = player.displayName
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${name} invited you to TickGains`,
          description: `${name} tracks their Old School RuneScape gains on TickGains. See how you stack up against them and follow each other's progress, free and no sign-up needed.`,
          imageUrl: weekly?.xpGained > 0 ? `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/challenge/image.png${player.mode === 'hardcore' ? '?mode=hardcore' : ''}` : `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/invite/${encodeURIComponent(player.username)}${player.mode === 'hardcore' ? '?world=hardcore' : ''}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // Account pages are for one person each, so they are left out of search results. (The SPA also sets this once it
  // loads; this is what a crawler sees on the very first byte.)
  for (const [route, title] of [['/login', 'Log in'], ['/signup', 'Create an account'], ['/forgot-password', 'Reset your password'], ['/reset-password', 'Choose a new password'], ['/verify-email', 'Confirm your email'], ['/admin/claims', 'Profile claims'], ['/account', 'Your account']]) {
    app.get(route, (req, res) => {
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${title} | TickGains`,
          description: 'Log in or create a TickGains account to keep your settings on every device.',
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}${route}`,
          noindex: true,
        }),
      )
    })
  }

  // Crawler-readable text for pages whose real content is drawn by the app: a heading, a line of intro and a few links.
  // The app replaces all of it when it loads, so visitors never see this copy.
  const OTHER_PAGES = [
    ['/discover', 'Discover players'],
    ['/leaderboard', 'Leaderboard'],
    ['/campfires', 'Campfires'],
    ['/planner', 'Account Planner'],
    ['/calculators', 'Skill calculators'],
    ['/methods', 'Training methods'],
    ['/afk', 'AFK training'],
    ['/money-making', 'Money making'],
    ['/guides', 'Skill guide maps'],
    ['/quests/all', 'Quest list'],
    ['/quests/xp', 'Quest XP rewards'],
    ['/clans', 'Clans'],
    ['/items', 'Grand Exchange prices'],
    ['/compare', 'Compare players'],
    ['/osrs-xp-table', 'OSRS XP table'],
    ['/plans', 'Plan guides'],
    ['/vs', 'Method comparisons'],
    ['/wrapped', 'OSRS Wrapped'],
    ['/resolutions', 'New year resolutions'],
    ['/osrs-wrapped-alternatives', 'OSRS Wrapped alternatives'],
    ['/osrs-bingo', 'OSRS bingo maker'],
    ['/runelite', 'RuneLite plugin'],
    ['/wise-old-man-clan-import', 'Import a clan from Wise Old Man'],
    ['/clan-wrapped', 'Clan Wrapped'],
  ]
  const pageBody = (h1, paragraphs, skip = '', faq = []) =>
    `<main><h1>${escapeHtml(h1)}</h1>${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}${faq.length ? `<h2>Questions</h2>${faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}` : ''}<nav>${OTHER_PAGES.filter(([href]) => href !== skip)
      .map(([href, label]) => `<a href="${href}">${label}</a>`)
      .join(' ')}</nav></main>`
  const plainPage = (res, { title, description, path: pagePath, h1, paragraphs, image = '/og-default.png', jsonLd, faq }) =>
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title,
        description,
        imageUrl: `${SITE_URL}${image}`,
        pageUrl: pagePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${pagePath}`,
        jsonLd,
        bodyHtml: pageBody(h1, paragraphs, pagePath, faq),
      }),
    )

  // The home page, and the three info pages. Without their own tags the info pages showed the home page's title and
  // canonical to anything that does not run scripts.
  const HOME_DESCRIPTION = 'Free OSRS XP tracker: hourly updates, XP gains and hiscores history for any player, no sign-up. Plan your next 99 with the Account Planner.'
  app.get('/', (req, res) =>
    plainPage(res, {
      title: 'OSRS XP Tracker & Hiscores History | TickGains',
      description: HOME_DESCRIPTION,
      path: '/',
      h1: 'OSRS XP Tracker and Hiscores History',
      paragraphs: [
        'TickGains is a free Old School RuneScape XP tracker. Enter any username to see XP gains, level-ups, records and hiscores history, saved hourly while a player is active. No sign-up needed.',
        'Plan your next 99 with the Account Planner, work out hours and GP with the skill calculators, compare players and race your clan in XP competitions.',
        'How it works: TickGains reads the public OSRS hiscores for each tracked player every hour while they are active and once a day when they go quiet, and keeps every snapshot. That history is what the XP gains, weekly and monthly leaderboards, records, goals and level-up timeline are built from. Players who were tracked before are imported from Wise Old Man, so a new profile is not blank.',
        'What you can do: see how much XP anyone gained today, this week or this month; set a goal and watch it fill in; plan a whole account with training routes, hours and GP estimates; look up what an item costs on the Grand Exchange; compare two players head to head; and join or start a clan with XP competitions.',
        'Where the numbers come from: XP and levels are the official hiscores. XP per hour and GP per hour for training methods are community estimates, so treat them as a guide and not a promise.',
      ],
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'TickGains',
          alternateName: ['TickGains.com', 'tickgains.com'],
          url: `${SITE_URL}/`,
          description: HOME_DESCRIPTION,
          potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/player/{search_term_string}` }, 'query-input': 'required name=search_term_string' },
        },
        { '@context': 'https://schema.org', '@type': 'Organization', name: 'TickGains', url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
      ],
    }),
  )
  app.get('/wrapped', (req, res) => {
    const year = seasonYear()
    const faq = fillYear(wrappedFaq, year)
    plainPage(res, {
      title: `OSRS Wrapped ${year}: Your RuneScape Year in Review | TickGains`,
      description: `Free OSRS Wrapped ${year}, your RuneScape year in review: XP gained, 99s, boss kills, biggest day and streaks as a story to share. Type your name, no sign-up.`,
      jsonLd: faq.length ? [faqLd(faq)] : undefined,
      path: '/wrapped',
      image: '/api/wrapped/image.png?v=2',
      h1: `Your ${year} OSRS Wrapped`,
      paragraphs: [
        `TickGains Wrapped is a free OSRS Wrapped and RuneScape Year in Review ${year}. It turns your ${year} in Old School RuneScape into a story you can share: XP gained, your skill of the year, your biggest day, your longest streak, every 99, your boss kills and clue scrolls, and what kind of player you are.`,
        'No history with TickGains yet? We pull your history from Wise Old Man when it was tracked regularly, and start tracking you from today. Free, no sign-up.',
      ],
      faq,
    })
  })
  app.get('/resolutions', (req, res) => {
    const year = resolutionsYear()
    const faq = [
      { q: `What are good OSRS new year's resolutions for ${year}?`, a: 'The popular ones are the max cape (99 in every skill), the quest cape, getting every skill to 90 or 80, a total level target like 2,000 or 2,200, and 99 in the one skill you have been putting off. Pick a few and the tool shows what each one costs in hours.' },
      { q: 'How are the hours worked out?', a: 'From the TickGains Account Planner: it takes your real XP from the hiscores and finds the fastest training method at every level, then adds up the hours. The quest cape adds the time the quests take, minus any you have ticked off in the quest tracker.' },
      { q: 'Will my goals fit in the year?', a: `Tell it how many hours a week you play. It shows the month you would finish at that pace, and if that is past ${year}, how many hours a week you would need to finish by 31 December.` },
      { q: 'Is it free?', a: 'Yes. No sign-up, just your OSRS name. The picture you can post is drawn in your browser and nothing is uploaded.' },
    ]
    plainPage(res, {
      title: `OSRS New Year's Resolutions ${year}: Will Your Goals Fit? | TickGains`,
      description: `Pick your ${year} OSRS goals, like max cape or quest cape, and see how many hours each takes from your real stats, whether it fits in the year and when you would finish. Free.`,
      jsonLd: [faqLd(faq)],
      path: '/resolutions',
      image: `/api/og/resolutions.png?v=${builtOn || '0'}`,
      h1: `Your ${year} OSRS resolutions`,
      paragraphs: [
        `Pick what you want to finish in ${year}: the max cape, the quest cape, every skill to 90, a total level, or 99 in a single skill. Enter your OSRS name and TickGains works out the hours for each goal from your real stats, using the Account Planner's fastest routes.`,
        `Then say how many hours a week you play. You get the month you would finish at that pace, and whether it fits in ${year}. If it does not, you see the hours a week it would take, so you can set a goal you will really keep.`,
        'Free, no sign-up. You can save a picture of your resolutions to post on Reddit, Discord or in your clan chat.',
      ],
      faq,
    })
  })
  if (wrappedAlternatives) {
    app.get(wrappedAlternatives.path, (req, res) => {
      const page = fillYear(wrappedAlternatives, seasonYear())
      const pageUrl = `${SITE_URL}${page.path}`
      const list = (items) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/api/wrapped/image.png?v=2`,
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'ItemList', name: page.h1, url: pageUrl, itemListElement: page.options.map((o, i) => ({ '@type': 'ListItem', position: i + 1, name: o.name, url: o.link.to ? `${SITE_URL}${o.link.to}` : o.link.href })) },
            faqLd(page.faq),
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>The short answer</h2>${list(page.picks.map((p) => `${p.want}: ${p.use}`))}${page.options
            .map((o, i) => `<h2>${i + 1}. ${escapeHtml(o.name)}</h2><p>${escapeHtml(o.best)}${o.ours ? ' (made by us)' : ''}. ${escapeHtml(o.summary)}</p><h3>Good</h3>${list(o.good)}<h3>Keep in mind</h3>${list(o.mind)}<p><a href="${escapeHtml(o.link.to || o.link.href)}">${escapeHtml(o.link.label)}</a></p>`)
            .join('')}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<p>${escapeHtml(page.checked)}.</p><nav>${OTHER_PAGES.filter(([href]) => href !== page.path)
            .map(([href, label]) => `<a href="${href}">${label}</a>`)
            .join(' ')}</nav></main>`,
        }),
      )
    })
  }
  if (osrsBingo) {
    app.get(osrsBingo.path, (req, res) => {
      const page = osrsBingo
      const pageUrl = `${SITE_URL}${page.path}`
      const list = (items) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'TickGains OSRS Bingo Maker',
              url: pageUrl,
              description: page.description,
              applicationCategory: 'GameApplication',
              operatingSystem: 'Any',
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            faqLd(page.faq),
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>How to run an OSRS bingo</h2><ol>${page.steps.map((s) => `<li><b>${escapeHtml(s.title)}.</b> ${escapeHtml(s.text)}</li>`).join('')}</ol><h2>What a tile can be</h2>${list(page.tileKinds.map((k) => `${k.name} (${k.example}): ${k.text}`))}<h2>${escapeHtml(page.presets.heading)}</h2><p>${escapeHtml(page.presets.lead)}</p>${list(page.presets.themes.map((t) => `${t.name}: ${t.text}`))}<p>${escapeHtml(page.presets.levels)}</p><h2>${escapeHtml(page.ideas.heading)}</h2>${list(page.ideas.items.map((i) => `${i.name}: ${i.text}`))}<h2>${escapeHtml(page.fair.heading)}</h2>${list(page.fair.points)}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<p><a href="/clans/mine">${escapeHtml(page.cta.label)}</a> · <a href="/clans">${escapeHtml(page.more.label)}</a></p><nav>${OTHER_PAGES.filter(([href]) => href !== page.path)
            .map(([href, label]) => `<a href="${href}">${label}</a>`)
            .join(' ')}</nav></main>`,
        }),
      )
    })
  }
  if (runelitePlugin) {
    app.get(runelitePlugin.path, (req, res) => {
      const page = runelitePlugin
      const pageUrl = `${SITE_URL}${page.path}`
      const list = (items) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [faqLd(page.faq)],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)} ${escapeHtml(page.status)}</p><h2>What it will do</h2>${list(page.features.map((f) => `${f.title}: ${f.text}`))}<h2>How it will work</h2><ol>${page.steps.map((s) => `<li><b>${escapeHtml(s.title)}.</b> ${escapeHtml(s.text)}</li>`).join('')}</ol><h2>${escapeHtml(page.private.heading)}</h2><p>${escapeHtml(page.private.lead)}</p><h3>What it sends</h3>${list(page.private.sends)}<h3>What it never sends</h3>${list(page.private.never)}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<nav>${OTHER_PAGES.filter(([href]) => href !== page.path)
            .map(([href, label]) => `<a href="${href}">${label}</a>`)
            .join(' ')}</nav></main>`,
        }),
      )
    })
  }
  if (clanImportPage) {
    app.get(clanImportPage.path, (req, res) => {
      const page = clanImportPage
      const pageUrl = `${SITE_URL}${page.path}`
      const list = (items) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [faqLd(page.faq)],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>How to import your clan</h2><ol>${page.steps.map((s) => `<li><b>${escapeHtml(s.title)}.</b> ${escapeHtml(s.text)}</li>`).join('')}</ol><h2>${escapeHtml(page.brings.heading)}</h2><p>${escapeHtml(page.brings.lead)}</p>${list(page.brings.items.map((i) => `${i.name}: ${i.text}`))}<h2>${escapeHtml(page.stays.heading)}</h2>${list(page.stays.points)}<h2>${escapeHtml(page.gets.heading)}</h2><p>${escapeHtml(page.gets.lead)}</p>${list(page.gets.items.map((i) => `${i.name}: ${i.text}`))}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<nav>${OTHER_PAGES.filter(([href]) => href !== page.path)
            .map(([href, label]) => `<a href="${href}">${label}</a>`)
            .join(' ')}</nav></main>`,
        }),
      )
    })
  }
  if (clanWrappedPage) {
    app.get(clanWrappedPage.path, (req, res) => {
      const page = clanWrappedPage
      const list = (items) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}${page.path}`,
          jsonLd: [faqLd(page.faq)],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>How to get your clan's Wrapped</h2><ol>${page.steps.map((s) => `<li><b>${escapeHtml(s.title)}.</b> ${escapeHtml(s.text)}</li>`).join('')}</ol><h2>${escapeHtml(page.shows.heading)}</h2><p>${escapeHtml(page.shows.lead)}</p>${list(page.shows.items.map((i) => `${i.name}: ${i.text}`))}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<nav>${OTHER_PAGES.filter(([href]) => href !== page.path)
            .map(([href, label]) => `<a href="${href}">${label}</a>`)
            .join(' ')}</nav></main>`,
        }),
      )
    })
  }
  // A clan's bingo: its own title in the tab and in a shared link. Like competitions, one bingo is not something to rank for, so it is left out of search.
  app.get('/clans/:slug/bingo/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id)
      const data = Number.isInteger(id) ? await getBingo(id) : null
      if (!data || data.event.clan.slug !== req.params.slug) return res.sendFile(path.join(distPath, 'index.html'))
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${data.event.title} | ${data.event.clan.name} bingo | TickGains`,
          description: `${data.event.title}: an OSRS bingo for ${data.event.clan.name} on TickGains. Follow the board, the teams and the standings.`,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/clans/${req.params.slug}/bingo/${id}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })
  app.get('/about', (req, res) =>
    plainPage(res, {
      title: 'About TickGains: Free OSRS XP Tracker | TickGains',
      description: 'TickGains is a free OSRS XP tracker: automatic hiscores snapshots, historical imports, an account planner and player discovery, no sign-up.',
      path: '/about',
      h1: 'About TickGains',
      paragraphs: [
        "TickGains is a free tracker for Old School RuneScape. Enter any OSRS username and it saves a snapshot of that player's public hiscores every hour while they are active, so you can see XP gains, level-ups and milestones over time.",
        'It is a fan project and is not affiliated with Jagex Ltd.',
      ],
    }),
  )
  app.get('/contact', (req, res) =>
    plainPage(res, {
      title: 'Contact TickGains: Feedback and Bug Reports | TickGains',
      description: 'Contact TickGains with feedback, bug reports or a request to remove a tracked username. The Discord is the quickest way to reach us.',
      path: '/contact',
      h1: 'Contact TickGains',
      paragraphs: ['Found a bug, have an idea, or want a tracked username removed? Join the TickGains Discord or use the feedback button on any page.'],
    }),
  )
  app.get('/quests', (req, res) =>
    plainPage(res, {
      title: 'OSRS Quest and Achievement Diary Tracker | TickGains',
      description: 'Free Old School RuneScape quest tracker and Achievement Diary checklist: tick off every quest and diary tier, see your quest points, and which training methods they open up in the account planner.',
      path: '/quests',
      h1: 'OSRS quest and Achievement Diary tracker',
      paragraphs: ['Tick off every Old School RuneScape quest, miniquest and Achievement Diary tier you have finished. See your quest points, what each quest needs and gives, and which training methods they open up in the TickGains account planner. No account needed; sign up free to keep it on every device.'],
    }),
  )
  // Quest pages: every quest, the XP quests give by skill and one page per quest (see src/data/questPages.js). Registered after /quests, before the catch-all.
  if (questContent) {
    const crumbList = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${item}` })) })
    const webPage = (name, url, description) => ({ '@context': 'https://schema.org', '@type': 'WebPage', name, url, description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } })
    const sendQuestPage = (res, { title, description, path: pagePath, jsonLd, bodyHtml }) =>
      res.send(injectCardMeta(indexHtmlTemplate, { title, description, imageUrl: `${SITE_URL}/og-default.png`, pageUrl: `${SITE_URL}${pagePath}`, jsonLd, bodyHtml }))

    app.get('/quests/all', (req, res) => {
      const list = questContent.list
      sendQuestPage(res, {
        title: list.title,
        description: list.description,
        path: list.path,
        jsonLd: [webPage(list.h1, `${SITE_URL}${list.path}`, list.description), crumbList([['Quests', '/quests'], ['Every quest', list.path]])],
        bodyHtml: questListBody(list),
      })
    })
    app.get('/quests/xp', (req, res) => {
      const index = questContent.index
      sendQuestPage(res, {
        title: index.title,
        description: index.description,
        path: index.path,
        jsonLd: [webPage(index.h1, `${SITE_URL}${index.path}`, index.description), crumbList([['Quests', '/quests'], ['Quest XP rewards', index.path]])],
        bodyHtml: questXpBody(index),
      })
    })
    app.get('/quests/xp/:skill', (req, res) => {
      const hub = questHubBySlug.get(String(req.params.skill).toLowerCase())
      if (!hub) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.params.skill !== hub.slug) return res.redirect(301, keepQuery(req, hub.path))
      sendQuestPage(res, {
        title: hub.title,
        description: hub.description,
        path: hub.path,
        jsonLd: [webPage(hub.h1, `${SITE_URL}${hub.path}`, hub.description), crumbList([['Quests', '/quests'], ['Quest XP rewards', '/quests/xp'], [hub.skill, hub.path]])],
        bodyHtml: questSkillBody(hub),
      })
    })
    app.get('/quests/:slug', (req, res, next) => {
      if (req.params.slug === 'route') return next()
      const page = questPageBySlug.get(String(req.params.slug).toLowerCase())
      if (!page) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.params.slug !== page.slug) return res.redirect(301, keepQuery(req, page.path))
      sendQuestPage(res, {
        title: page.title,
        description: page.description,
        path: page.path,
        jsonLd: [
          webPage(page.h1, `${SITE_URL}${page.path}`, page.description),
          crumbList([['Quests', '/quests'], ['Every quest', '/quests/all'], [page.name, page.path]]),
          ...(page.faq.length ? [faqLd(page.faq)] : []),
        ],
        bodyHtml: questPageBody(page, questContent.checked),
      })
    })
  }
  app.get('/release-notes', (req, res) =>
    plainPage(res, {
      title: "Release Notes: What's New on TickGains | TickGains",
      description: 'Everything new on TickGains, day by day: new features, improvements and bug fixes for the OSRS XP tracker, account planner, Smart Planner, Discover and clans.',
      path: '/release-notes',
      h1: 'TickGains release notes',
      paragraphs: ['What is new on TickGains, day by day: new features, improvements and bug fixes for the OSRS XP tracker, the account planner and Smart Planner, Discover, Grand Exchange prices and clans.'],
    }),
  )
  app.get('/privacy', (req, res) =>
    plainPage(res, {
      title: 'Privacy Policy | TickGains',
      description: 'How TickGains handles data: public OSRS hiscores snapshots, optional accounts, an optional email list and usage analytics.',
      path: '/privacy',
      h1: 'TickGains Privacy Policy',
      paragraphs: ['How TickGains handles data: public OSRS hiscores snapshots, optional accounts, an optional email list, a simple record of what is used, and analytics.'],
    }),
  )

  app.get('/terms', (req, res) =>
    plainPage(res, {
      title: 'Terms of Service | TickGains',
      description: 'The terms for using TickGains, its RuneLite plugin and its Discord bot: a free fan-made OSRS tool, not affiliated with Jagex.',
      path: '/terms',
      h1: 'TickGains Terms of Service',
      paragraphs: ['The terms for using TickGains, its RuneLite plugin and its Discord bot: a free fan-made tool for Old School RuneScape, not affiliated with Jagex, provided as it is.'],
    }),
  )

  // Player comparison. The landing page is indexable; a specific pairing is an endless set of user-chosen URLs, so
  // those carry noindex (they still unfurl nicely in Discord and X, which is what they are shared for).
  const compareDescription = 'Compare two Old School RuneScape players side by side: XP gained, levels, rank movement and how consistently each one trains.'
  app.get('/compare', (req, res) => {
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: 'Compare OSRS Players | TickGains',
        description: compareDescription,
        imageUrl: `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}/compare`,
        bodyHtml: pageBody('Compare OSRS Players', [compareDescription], '/compare'),
      }),
    )
  })

  app.get('/compare/:a/:b?', async (req, res, next) => {
    try {
      const { a, b } = req.params
      if (!b) {
        return res.send(
          injectCardMeta(indexHtmlTemplate, {
            title: 'Compare OSRS Players | TickGains',
            description: compareDescription,
            imageUrl: `${SITE_URL}/og-default.png`,
            pageUrl: `${SITE_URL}/compare`,
            noindex: true,
          }),
        )
      }
      const [pa, pb] = await Promise.all([getPlayerByUsername(a), getPlayerByUsername(b)])
      const [wa, wb] = await Promise.all([
        pa ? getWeeklyCardData(pa.id, 'Overall').catch(() => null) : null,
        pb ? getWeeklyCardData(pb.id, 'Overall').catch(() => null) : null,
      ])
      const nameA = (pa?.displayName || a).slice(0, 12)
      const nameB = (pb?.displayName || b).slice(0, 12)
      let description = `${nameA} vs ${nameB} in Old School RuneScape: XP gained, levels, rank movement and training consistency, side by side on TickGains.`
      if (wa && wb) description = `${nameA} gained ${formatXp(wa.xpGained)} XP and ${nameB} gained ${formatXp(wb.xpGained)} XP in the last 7 days. See the full head-to-head on TickGains.`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${nameA} vs ${nameB} | OSRS XP Comparison | TickGains`,
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/compare/${encodeURIComponent(nameA)}/${encodeURIComponent(nameB)}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  app.get('/leaderboard', (req, res) => {
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: 'OSRS Leaderboards | TickGains',
        description: 'OSRS leaderboards for every kind of account: ironman, hardcore, ultimate, level 3 skillers, pures, zerkers and free-to-play. XP gains, total XP, total level, bosses and clues.',
        imageUrl: `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}/leaderboard`,
        jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'OSRS Leaderboards', url: `${SITE_URL}/leaderboard`, description: 'OSRS leaderboards for every kind of account.', isPartOf: { '@type': 'WebSite', name: 'TickGains', url: `${SITE_URL}/` } },
        bodyHtml: pageBody('OSRS Leaderboards', ['OSRS leaderboards for every kind of account: ironman, hardcore, ultimate, level 3 skillers, pures, zerkers and free-to-play. XP gains, total XP, total level, bosses and clues.'], '/leaderboard'),
      }),
    )
  })

  // Calculator pages: unique title, description, canonical, structured data and crawler-readable text per skill.
  const calcLinks = (skip) =>
    calculators
      .filter((c) => c.slug !== skip)
      .map((c) => `<a href="/calculators/${c.slug}">${escapeHtml(c.name)} calculator</a>`)
      .join(' ')

  // Links to every goal page of one skill, skipping the page being shown.
  const goalLinksHtml = (slug, skipGoal) => {
    const list = (goalPagesBySkill.get(slug) || []).filter((g) => g.path.split('/').pop() !== skipGoal)
    return list.length ? `<nav><h2>Popular goals</h2>${list.map((g) => `<a href="${g.path}">${escapeHtml(g.skill)} ${escapeHtml(g.label)}</a>`).join(' ')}</nav>` : ''
  }

  // The answer and tables at the top of a skill's calculator, the same as the page shows.
  const summaryHtml = (summary, skill) => {
    if (!summary) return ''
    const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
    const cells = (values) => values.map((v) => `<td>${escapeHtml(v)}</td>`).join('')
    return `<h2>${escapeHtml(summary.heading)}</h2><p>${escapeHtml(summary.answer)}</p><h3>Time left to 99 ${escapeHtml(skill)}</h3>${table(
      ['From level', 'XP needed', 'Fastest time'],
      summary.times.map((t) => `<tr><td><a href="${t.path}">${t.from} to 99</a></td>${cells([t.xp.toLocaleString('en-US'), t.hoursText])}</tr>`),
    )}<h3>${escapeHtml(skill)} training methods</h3>${table(
      ['Method', 'Levels', 'XP per hour', 'GP per hour'],
      summary.methods.map((m) => `<tr>${cells([m.name, m.levels, m.xpText, m.gpText])}</tr>`),
    )}`
  }

  app.get('/calculators', (req, res) => {
    const description = 'Free OSRS skill calculators for every skill. Work out the XP, training hours and gp needed to reach your next level, or level 99, with real training methods.'
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: 'OSRS Skill Calculators | TickGains',
        description,
        imageUrl: `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}/calculators`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'OSRS Skill Calculators',
          url: `${SITE_URL}/calculators`,
          description,
          hasPart: calculators.map((c) => ({ '@type': 'WebApplication', name: `OSRS ${c.name} Calculator`, url: `${SITE_URL}/calculators/${c.slug}` })),
        },
        bodyHtml: `<main><h1>OSRS Skill Calculators</h1><p>${escapeHtml(description)}</p><nav>${calcLinks('')}</nav><p><a href="/planner">Account Planner</a></p></main>`,
      }),
    )
  })

  app.get('/calculators/:slug', (req, res) => {
    const slug = req.params.slug
    const calc = calculators.find((c) => c.slug === slug.toLowerCase())
    if (!calc) return res.status(404).sendFile(path.join(distPath, 'index.html'))
    // One canonical URL per calculator: other casings redirect.
    if (slug !== calc.slug) return res.redirect(301, keepQuery(req, `/calculators/${calc.slug}`))
    const pageUrl = `${SITE_URL}/calculators/${calc.slug}`
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: calc.title,
        description: calc.description,
        imageUrl: pageCardUrl(`calculators/${calc.slug}`),
        pageUrl,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: `OSRS ${calc.name} Calculator`,
            url: pageUrl,
            description: calc.description,
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Calculators', item: `${SITE_URL}/calculators` },
              { '@type': 'ListItem', position: 2, name: calc.name, item: pageUrl },
            ],
          },
        ],
        bodyHtml: `<main><h1>OSRS ${escapeHtml(calc.name)} Calculator</h1><p>${escapeHtml(calc.lead)}</p>${summaryHtml(skillSummaries[calc.slug], calc.name)}${calc.guide.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}${goalLinksHtml(calc.slug, '')}<nav>${calcLinks(calc.slug)}</nav><p>${methodHubBySlug.has(calc.slug) ? `<a href="/methods/${calc.slug}">${escapeHtml(calc.name)} training methods</a> · ` : ''}${questXpLink(calc.slug, calc.name, '', ' · ')}<a href="/calculators">All calculators</a> · <a href="/planner">Account Planner</a></p></main>`,
      }),
    )
  })

  // Per-goal pages: the quick answer, route and method tables, milestones and FAQ, in HTML a crawler can read
  // before any script runs, plus FAQPage and breadcrumb structured data.
  app.get('/calculators/:slug/:goal', (req, res) => {
    const { slug, goal } = req.params
    const page = goalPageByPath.get(`/calculators/${slug.toLowerCase()}/${goal.toLowerCase()}`)
    if (!page) {
      // Unknown goal: fall back to the skill page (or the directory), never a soft 404.
      const calc = calculators.find((c) => c.slug === slug.toLowerCase())
      return res.redirect(302, calc ? `/calculators/${calc.slug}` : '/calculators')
    }
    if (slug !== page.slug || goal !== page.path.split('/').pop()) return res.redirect(301, keepQuery(req, page.path))
    const pageUrl = `${SITE_URL}${page.path}`
    const table = (head, rows) =>
      `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    const fast = page.routes.find((r) => r.id === 'fast')
    const sameGoal = goalPages.filter((g) => g.from === page.from && g.to === page.to && g.slug !== page.slug && g.category === page.category).slice(0, 8)
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: page.title,
        description: page.description,
        imageUrl: pageCardUrl(`calculators/${page.slug}/${page.path.split('/').pop()}`),
        pageUrl,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: page.title.replace(' | TickGains', ''),
            url: pageUrl,
            description: page.description,
            isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Calculators', item: `${SITE_URL}/calculators` },
              { '@type': 'ListItem', position: 2, name: page.skill, item: `${SITE_URL}/calculators/${page.slug}` },
              { '@type': 'ListItem', position: 3, name: page.label, item: pageUrl },
            ],
          },
        ],
        bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>Quick answer</h2><p>${escapeHtml(page.summary)}</p>${table(
          ['Route', 'Time', 'Net GP'],
          page.routes.map((r) => [r.label, r.hoursText, r.gpText]),
        )}<h2>Fastest route, level by level</h2>${table(
          ['Levels', 'Method', 'XP', 'XP per hour', 'Time'],
          fast.steps.map((s) => [`${s.from} to ${s.to}`, s.method, s.xp.toLocaleString('en-US'), s.xpPerHour.toLocaleString('en-US'), s.hoursText]),
        )}<h2>${escapeHtml(page.skill)} methods</h2>${table(
          ['Method', 'Levels', 'XP per hour', 'GP per hour'],
          page.methods.map((m) => [m.name, `${m.minLevel}${m.maxLevel != null ? ` to ${m.maxLevel}` : '+'}`, (m.xpPerHourText || m.xpPerHour.toLocaleString('en-US')), m.gpText]),
        )}<h2>XP milestones</h2>${table(
          ['Level', 'Total XP', `XP from level ${page.from}`],
          page.milestones.map((m) => [String(m.level), m.totalXp.toLocaleString('en-US'), m.fromStart.toLocaleString('en-US')]),
        )}<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}${goalLinksHtml(page.slug, page.path.split('/').pop())}<nav>${sameGoal
          .map((g) => `<a href="${g.path}">${escapeHtml(g.skill)} ${escapeHtml(g.label)}</a>`)
          .join(' ')}</nav><p><a href="/calculators/${page.slug}">${escapeHtml(page.skill)} calculator</a> · <a href="/calculators">All calculators</a> · <a href="/planner">Account Planner</a></p></main>`,
      }),
    )
  })

  // The XP table, in HTML a crawler can read before any script runs.
  if (xpTable) {
    app.get(xpTable.path, (req, res) => {
      const pageUrl = `${SITE_URL}${xpTable.path}`
      const num = (n) => n.toLocaleString('en-US')
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: xpTable.title,
          description: xpTable.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'WebPage', name: xpTable.title.replace(' | TickGains', ''), url: pageUrl, description: xpTable.description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } },
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: xpTable.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
          ],
          bodyHtml: `<main><h1>${escapeHtml(xpTable.h1)}</h1><p>${escapeHtml(xpTable.lead)}</p><ul>${(xpTable.keys || []).map((k) => `<li>Level ${k.level}: ${k.xp.toLocaleString('en-US')} XP</li>`).join('')}</ul><table><thead><tr><th>Level</th><th>Total XP</th><th>XP to next level</th></tr></thead><tbody>${xpTable.rows
            .map((r) => `<tr><td>${r.level}</td><td>${num(r.xp)}</td><td>${r.toNext == null ? '' : num(r.toNext)}</td></tr>`)
            .join('')}</tbody></table><h2>Common questions</h2>${xpTable.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<h2>How long will it take?</h2><ul>${(xpTable.calculators || []).map((c) => `<li><a href="${c.path}">${escapeHtml(c.name)} calculator</a></li>`).join('')}</ul><p><a href="/calculators">Skill calculators</a> · <a href="/plans">Plan guides</a> · <a href="/planner">Account Planner</a></p></main>`,
        }),
      )
    })
  }

  // Plan guides: an index, and one page per whole-account goal.
  if (planGuides.length) {
    app.get('/plans', (req, res) => {
      const description = 'OSRS plan guides: how long and how much XP a max cape, all 90s, all 70s or a total level goal takes, ready to open in the Account Planner.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'OSRS Plan Guides: Max Cape, All 90s, Total Level | TickGains',
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/plans`,
          bodyHtml: `<main><h1>OSRS Plan Guides</h1><p>${escapeHtml(description)}</p><ul>${planGuides
            .map((g) => `<li><a href="${g.path}">${escapeHtml(g.h1)}</a>: ${escapeHtml(g.summary)}</li>`)
            .join('')}</ul><h2>Compare the plans</h2><table><thead><tr><th>Plan</th><th>XP</th><th>Training time</th><th>Days at 2 hours a day</th></tr></thead><tbody>${planGuides
            .map((g) => `<tr><td><a href="${g.path}">${escapeHtml(g.name)}</a></td><td>${g.totalXp.toLocaleString('en-US')}</td><td>${escapeHtml(g.hoursText)}</td><td>${escapeHtml(g.daysAt[0].days)}</td></tr>`)
            .join('')}</tbody></table>${rankingPages.length ? `<h2>Rankings</h2><ul>${rankingPages.map((r) => `<li><a href="${r.path}">${escapeHtml(r.h1)}</a>: ${escapeHtml(r.short)}</li>`).join('')}</ul>` : ''}<p><a href="/planner">Account Planner</a> · <a href="/calculators">Skill calculators</a> · <a href="/osrs-xp-table">OSRS XP table</a></p></main>`,
        }),
      )
    })

    app.get('/plans/:slug', (req, res) => {
      const page = planGuideByPath.get(`/plans/${String(req.params.slug).toLowerCase()}`)
      if (!page) return res.redirect(302, '/plans')
      if (req.params.slug !== page.slug) return res.redirect(301, keepQuery(req, page.path))
      const pageUrl = `${SITE_URL}${page.path}`
      const num = (n) => n.toLocaleString('en-US')
      const others = planGuides.filter((g) => g.slug !== page.slug)
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: pageCardUrl(`plans/${page.slug}`),
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'WebPage', name: page.title.replace(' | TickGains', ''), url: pageUrl, description: page.description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } },
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Plan guides', item: `${SITE_URL}/plans` },
                { '@type': 'ListItem', position: 2, name: page.name, item: pageUrl },
              ],
            },
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>Quick answer</h2><p>${escapeHtml(page.summary)}</p><h2>Skill by skill, in training order</h2><table><thead><tr><th>Order</th><th>Skill</th><th>Levels</th><th>XP</th><th>Time</th><th>Net GP</th><th>Methods</th></tr></thead><tbody>${page.skills
            .map((s) => `<tr><td>${s.order}</td><td><a href="${s.calcPath}">${escapeHtml(s.skill)}</a></td><td>${s.from} to ${s.to}</td><td>${num(s.xp)}</td><td>${escapeHtml(s.hoursText)}</td><td>${escapeHtml(s.gpText)}</td><td>${(s.methods || [])
              .map((m) => `${m.path ? `<a href="${m.path}">${escapeHtml(m.name)}</a>` : escapeHtml(m.name)} (${m.from} to ${m.to})`)
              .join(', ')}</td></tr>`)
            .join('')}</tbody></table><h2>At your pace</h2><ul>${(page.pace || []).map((p) => `<li>${p.hoursPerDay} hours a day: ${escapeHtml(p.days)} days</li>`).join('')}</ul><p><a href="${escapeHtml(page.plannerHref)}">Open this plan in the Account Planner</a></p><h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<nav><h2>More plan guides</h2>${others
            .map((g) => `<a href="${g.path}">${escapeHtml(g.name)}</a>`)
            .join(' ')}</nav><p><a href="/plans">All plan guides</a> · <a href="/osrs-xp-table">OSRS XP table</a> · <a href="/calculators">Skill calculators</a></p></main>`,
        }),
      )
    })
  }

  // Ranking pages: every skill compared on one question (fastest 99s, cheapest 99s, account milestones), from the planner's own sums.
  if (rankingPages.length) {
    app.get('/rankings/:slug', (req, res) => {
      const page = rankingByPath.get(`/rankings/${String(req.params.slug).toLowerCase()}`)
      if (!page) return res.redirect(302, '/plans')
      if (req.params.slug !== page.slug) return res.redirect(301, keepQuery(req, page.path))
      const pageUrl = `${SITE_URL}${page.path}`
      const others = rankingPages.filter((r) => r.slug !== page.slug)
      const cell = (c) => {
        if (c.skill) return `<a href="${c.href}">${escapeHtml(c.text)}</a>${c.links?.length ? ` (${c.links.map((m) => (m.href ? `<a href="${m.href}">${escapeHtml(m.text)}</a>` : escapeHtml(m.text))).join(', ')})` : ''}`
        return c.href ? `<a href="${c.href}">${escapeHtml(c.text)}</a>` : escapeHtml(c.text)
      }
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'WebPage', name: page.title.replace(' | TickGains', ''), url: pageUrl, description: page.description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } },
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Plan guides', item: `${SITE_URL}/plans` },
                { '@type': 'ListItem', position: 2, name: page.name, item: pageUrl },
              ],
            },
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>Quick answer</h2><p>${escapeHtml(page.summary)}</p>${page.sections
            .map(
              (s) =>
                `<h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(s.note)}</p><table><thead><tr>${s.columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('')}</tr></thead><tbody>${s.rows
                  .map((row) => `<tr>${row.map((c) => `<td>${cell(c)}</td>`).join('')}</tr>`)
                  .join('')}</tbody></table>`,
            )
            .join('')}<p><a href="/planner">Plan it for your own account in the Account Planner</a></p><h2>Common questions</h2>${page.faq
            .map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`)
            .join('')}<nav><h2>More rankings and plans</h2>${[...others.map((r) => `<a href="${r.path}">${escapeHtml(r.name)}</a>`), '<a href="/plans/max-cape">Max cape calculator</a>'].join(' ')}</nav><p><a href="/plans">All plan guides</a> · <a href="/osrs-xp-table">OSRS XP table</a> · <a href="/calculators">Skill calculators</a></p></main>`,
        }),
      )
    })
  }

  // Method comparisons: two training methods side by side, an index and one page per pair (see src/data/comparisons.js).
  if (comparisonPages.length) {
    const tableOf = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    app.get('/vs', (req, res) => {
      const description = 'Compare OSRS training methods side by side: XP an hour, gp, effort and requirements at every level, and which is quicker for your account.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'OSRS Training Method Comparisons | TickGains',
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/vs`,
          bodyHtml: `<main><h1>OSRS Method Comparisons</h1><p>${escapeHtml(description)}</p><ul>${comparisonPages
            .map((c) => `<li><a href="${c.path}">${escapeHtml(c.h1)}</a>: ${escapeHtml(c.headline)}</li>`)
            .join('')}</ul><p><a href="/methods">Training methods</a> · <a href="/planner">Account Planner</a> · <a href="/rankings/fastest-99s">Fastest 99s</a></p></main>`,
        }),
      )
    })

    app.get('/vs/:slug', (req, res) => {
      const page = comparisonByPath.get(`/vs/${String(req.params.slug).toLowerCase()}`)
      if (!page) return res.redirect(302, '/vs')
      if (req.params.slug !== page.slug) return res.redirect(301, keepQuery(req, page.path))
      const pageUrl = `${SITE_URL}${page.path}`
      const others = comparisonPages.filter((c) => c.slug !== page.slug)
      const [sa, sb] = page.sides
      const side = (s) => `<h2>${escapeHtml(s.name)}</h2><ul>${s.methods.map((m) => `<li>${m.path ? `<a href="${m.path}">${escapeHtml(m.name)}</a>` : escapeHtml(m.name)}: levels ${escapeHtml(m.levels)}, ${escapeHtml(m.rateText)} XP an hour, ${escapeHtml(m.gpText)}, ${escapeHtml(m.effort)} effort${m.requirements ? `, needs ${escapeHtml(m.requirements)}` : ''}</li>`).join('')}</ul>`
      const cellOf = (x) => (x ? `${escapeHtml(x.rateText)} XP/h, ${escapeHtml(x.gpText)} (${escapeHtml(x.name)})` : 'Not available')
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'WebPage', name: page.title.replace(' | TickGains', ''), url: pageUrl, description: page.description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } },
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Method comparisons', item: `${SITE_URL}/vs` },
                { '@type': 'ListItem', position: 2, name: page.name, item: pageUrl },
              ],
            },
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p>${side(sa)}${side(sb)}<h2>The verdict</h2><ul>${page.verdict.map((v) => `<li>${escapeHtml(v)}</li>`).join('')}</ul><p>${escapeHtml(page.note)}</p><h2>Level by level</h2>${tableOf(
            ['Level', page.names.a, page.names.b],
            page.bands.map((b) => [String(b.level), cellOf(b.a), cellOf(b.b)]),
          )}${
            page.time.length ? `<h2>How long each takes</h2>${tableOf(['Levels', 'XP', page.names.a, page.names.b], page.time.map((t) => [`${t.from} to ${t.to}`, String(t.xp.toLocaleString('en-US')), escapeHtml(t.a || 'Not available'), escapeHtml(t.b || 'Not available')]))}` : ''
          }<p><a href="/planner">See which is quicker for your own account in the Account Planner</a></p><h2>Common questions</h2>${page.faq
            .map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`)
            .join('')}<h2>About these figures</h2><p>${escapeHtml(page.rateNote)}</p><nav><h2>More comparisons</h2>${others
            .map((c) => `<a href="${c.path}">${escapeHtml(c.name)}</a>`)
            .join(' ')} <a href="/methods/${page.skillSlug}">All ${escapeHtml(page.skill)} methods</a></nav><p><a href="/vs">All comparisons</a> · <a href="/methods">Training methods</a></p></main>`,
        }),
      )
    })
  }

  // Training methods: an index, one page per skill and one per method, from the planner's own method catalog (see src/data/methodPages.js).
  if (methodPages.length) {
    const num = (n) => n.toLocaleString('en-US')
    const table = (head, rows) =>
      `<table><thead><tr>${head.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    const crumb = (items) => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${item}` })),
    })
    const webPage = (name, url, description) => ({ '@context': 'https://schema.org', '@type': 'WebPage', name, url, description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } })

    app.get('/methods', (req, res) => {
      const description = 'OSRS training methods for every skill: XP per hour, GP per hour, levels and requirements for each, from the same catalog the Account Planner uses.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'OSRS Training Methods: XP per Hour & GP | TickGains',
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/methods`,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'OSRS Training Methods', url: `${SITE_URL}/methods`, description, hasPart: methodHubs.map((h) => ({ '@type': 'WebPage', name: `${h.skill} training methods`, url: `${SITE_URL}${h.path}` })) },
            crumb([['Training methods', '/methods']]),
          ],
          bodyHtml: `<main><h1>Find your next training method</h1><p>${escapeHtml(description)}</p><h2>Explore by skill</h2><ul>${methodHubs
            .map((h) => `<li><a href="${h.path}">${escapeHtml(h.skill)} training methods</a>: ${h.methods.length} methods, levels ${h.methods[0].minLevel} to 99</li>`)
            .join('')}</ul>${methodExtras.collections
            .map((c) => `<h2>${escapeHtml(c.label)}</h2><p>${escapeHtml(c.note)}</p><ul>${c.rows.map((r) => `<li><a href="${r.path}">${escapeHtml(r.name)}</a> (${escapeHtml(r.skill)}): ${escapeHtml(r.value)}</li>`).join('')}</ul>`)
            .join('')}<p><a href="/afk">AFK training guide</a> · <a href="/money-making">Skilling money makers</a> · <a href="/planner">Account Planner</a> · <a href="/calculators">Skill calculators</a> · <a href="/plans">Plan guides</a></p></main>`,
        }),
      )
    })

    app.get('/methods/:skill', (req, res) => {
      const hub = methodHubBySlug.get(String(req.params.skill).toLowerCase())
      if (!hub) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.params.skill !== hub.slug) return res.redirect(301, keepQuery(req, hub.path))
      const pageUrl = `${SITE_URL}${hub.path}`
      const best = [...hub.methods].sort((a, b) => b.avgRate - a.avgRate)[0]
      const description = `Every OSRS ${hub.skill} training method with XP per hour, GP per hour, levels and effort: ${hub.methods.length} methods from level ${hub.methods[0].minLevel} to 99. The fastest is ${best.name}.`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `OSRS ${hub.skill} Training Methods: XP/hr & GP | TickGains`,
          description,
          imageUrl: pageCardUrl(`methods/${hub.slug}`),
          pageUrl,
          jsonLd: [
            webPage(`OSRS ${hub.skill} training methods`, pageUrl, description),
            { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: hub.methods.map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.name, url: `${SITE_URL}${m.path}` })) },
            crumb([['Training methods', '/methods'], [hub.skill, hub.path]]),
          ],
          bodyHtml: `<main><h1>OSRS ${escapeHtml(hub.skill)} Training Methods</h1><p>${escapeHtml(description)}</p>${
            (methodExtras.picks[hub.slug] || []).length
              ? `<h2>Recommended</h2><ul>${methodExtras.picks[hub.slug].map((p) => `<li>${escapeHtml(p.label)}: <a href="${p.path}">${escapeHtml(p.name)}</a>, ${escapeHtml(p.value)}, levels ${escapeHtml(p.levels)}${p.needs ? `, needs ${escapeHtml(p.needs)}` : ''}</li>`).join('')}</ul>`
              : ''
          }<h2>All training methods</h2>${table(
            ['Method', 'Levels', 'XP per hour', 'GP per hour', 'Effort'],
            hub.methods.map((m) => [`<a href="${m.path}">${escapeHtml(m.name)}</a>`, escapeHtml(m.levels), escapeHtml(m.rateText), escapeHtml(m.gpText), escapeHtml(m.intensity)]),
          )}<p>${afkLink(hub.slug)}${hub.hasCalc ? `<a href="/calculators/${hub.slug}">${escapeHtml(hub.skill)} calculator</a> · ` : ''}${questXpLink(hub.slug, hub.skill, '', ' · ')}<a href="/methods">All training methods</a> · <a href="/planner">Account Planner</a></p></main>`,
        }),
      )
    })

    app.get('/methods/:skill/:id', async (req, res) => {
      const page = methodPageByPath.get(`/methods/${String(req.params.skill).toLowerCase()}/${String(req.params.id).toLowerCase()}`)
      if (!page) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.params.skill !== page.skillSlug || req.params.id !== page.id) return res.redirect(301, keepQuery(req, page.path))
      const pageUrl = `${SITE_URL}${page.path}`
      // What the method uses up, linked to each item's Grand Exchange page when there is one.
      let itemSlugs = new Map()
      if (page.supplies?.length) {
        try {
          itemSlugs = new Map((await getItemIndex()).items.map((it) => [it.name.toLowerCase(), it.slug]))
        } catch {
          /* prices unavailable: the names are listed without links */
        }
      }
      const item = (name) => (itemSlugs.has(name.toLowerCase()) ? `<a href="/items/${itemSlugs.get(name.toLowerCase())}">${escapeHtml(name)}</a>` : escapeHtml(name))
      const list = (rows) => `<ul>${rows.map((r) => `<li>${r}</li>`).join('')}</ul>`
      const guide = `${
        page.places?.length ? `<h2>Where to train</h2>${list(page.places.map((p) => `<b>${escapeHtml(p.name)}</b>${p.note ? `: ${escapeHtml(p.note)}` : ''}`))}` : ''
      }<h2>How to train</h2><p>${escapeHtml(page.lead)}</p>${page.pros?.length ? `<h3>Good</h3>${list(page.pros.map(escapeHtml))}` : ''}${page.cons?.length ? `<h3>Not so good</h3>${list(page.cons.map(escapeHtml))}` : ''}<h2>Requirements</h2>${
        page.needs?.length ? list(page.needs.map(escapeHtml)) : '<p>The method itself has no quest, diary or item requirement.</p>'
      }${page.placeNeeds?.length ? list(page.placeNeeds.map((n) => `${escapeHtml(n)}.`)) : ''}${page.supplies?.length ? `<h2>What it uses</h2>${list(page.supplies.map(item))}` : ''}${
        page.faster?.length
          ? `<h2>When to switch</h2>${list(page.faster.map((f) => `From level ${f.level}, <a href="${f.path}">${escapeHtml(f.name)}</a> gives about ${escapeHtml(f.rateText)} XP an hour${f.needs ? ` (needs ${escapeHtml(f.needs)})` : ''}.`))}`
          : ''
      }`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: page.title,
          description: page.description,
          imageUrl: pageCardUrl(`methods/${page.skillSlug}/${page.id}`),
          pageUrl,
          jsonLd: [
            webPage(page.title.replace(' | TickGains', ''), pageUrl, page.description),
            { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
            crumb([['Training methods', '/methods'], [page.skill, `/methods/${page.skillSlug}`], [page.name, page.path]]),
          ],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>At a glance</h2>${table(
            ['XP per hour', 'GP per hour', 'Levels', 'Effort', 'Requirements'],
            [[escapeHtml(page.rateText), escapeHtml(page.gpText), escapeHtml(page.levels), escapeHtml(page.intensity), escapeHtml(page.requirements || 'None')]],
          )}${guide}${page.ladder.length > 1 ? `<h2>XP per hour by level</h2>${table(['From level', 'XP per hour'], page.ladder.map((l) => [String(l.level), num(l.rate)]))}` : ''}${
            page.rows.length
              ? `<h2>How long it takes</h2>${table(['Levels', 'XP', 'Time'], page.rows.map((r) => [`${r.from} to ${r.to}`, num(r.xp), escapeHtml(r.hoursText)]))}<p>${escapeHtml(page.faq[page.faq.length - 1].a)}</p>`
              : ''
          }${
            page.alternatives.length
              ? `<h2>Other ${escapeHtml(page.skill)} methods for these levels</h2>${table(
                  ['Method', 'Levels', 'XP per hour', 'GP per hour'],
                  page.alternatives.map((a) => [`<a href="${a.path}">${escapeHtml(a.name)}</a>`, escapeHtml(a.levels), escapeHtml(a.rateText), escapeHtml(a.gpText)]),
                )}`
              : ''
          }${
            (page.compare || []).length
              ? `<h2>Compare ${escapeHtml(page.name)}</h2><ul>${page.compare.map((c) => `<li><a href="${c.path}">${escapeHtml(c.name)}</a></li>`).join('')}</ul>`
              : ''
          }<h2>Common questions</h2>${page.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<h2>About these figures</h2><p>${escapeHtml(methodExtras.rateNote)}</p>${page.placesChecked ? `<p>Places to train were checked against the OSRS Wiki on ${escapeHtml(page.placesChecked)}.</p>` : ''}<p>${page.plannerHref ? `<a href="${escapeHtml(page.plannerHref)}">Plan this method in the Account Planner</a> · ` : ''}${page.intensity === 'AFK' ? afkLink(page.skillSlug) : ''}<a href="/methods/${page.skillSlug}">All ${escapeHtml(page.skill)} methods</a> · ${page.hasCalc ? `<a href="/calculators/${page.skillSlug}">${escapeHtml(page.skill)} calculator</a> · ` : ''}<a href="/methods">Training methods</a></p></main>`,
        }),
      )
    })

    // The AFK guides and the money makers page: one question each, answered across the skills.
    const sendList = (req, res, list) => {
      if (!list) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.path !== list.path) return res.redirect(301, keepQuery(req, list.path))
      const pageUrl = `${SITE_URL}${list.path}`
      const link = (r) => `<a href="${r.path}">${escapeHtml(r.name)}</a>`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: list.title,
          description: list.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            webPage(list.h1, pageUrl, list.description),
            { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.rows.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.name, url: `${SITE_URL}${r.path}` })) },
            faqLd(list.faq),
            crumb(list.kind === 'topic' ? [['AFK training', '/afk'], [list.label, list.path]] : [[list.label, list.path]]),
          ],
          bodyHtml: `<main><h1>${escapeHtml(list.h1)}</h1><p>${escapeHtml(list.intro)}</p>${table(
            ['Method', 'Skill', 'Levels', 'XP per hour', 'GP per hour', 'Effort', 'Needs'],
            list.rows.map((r) => [link(r), escapeHtml(r.skill), escapeHtml(r.levels), escapeHtml(r.rateText), escapeHtml(r.gpText), escapeHtml(r.intensity), escapeHtml(r.needs)]),
          )}${
            list.low.length
              ? `<h2>Low effort, if you can click more often</h2><ul>${list.low.map((r) => `<li>${link(r)}: levels ${escapeHtml(r.levels)}, ${escapeHtml(r.rateText)} XP an hour, ${escapeHtml(r.gpText)}</li>`).join('')}</ul>`
              : ''
          }<h2>Common questions</h2>${list.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}<p>${escapeHtml(methodExtras.rateNote)}</p><nav>${trainingLists
            .filter((l) => l.path !== list.path)
            .map((l) => `<a href="${l.path}">${escapeHtml(l.h1)}</a>`)
            .join(' ')} <a href="/methods">Training methods</a> <a href="/planner">Account Planner</a></nav></main>`,
        }),
      )
    }
    app.get('/afk', (req, res) => sendList(req, res, trainingListByPath.get('/afk')))
    app.get('/afk/:topic', (req, res) => sendList(req, res, trainingListByPath.get(`/afk/${String(req.params.topic).toLowerCase()}`)))
    app.get('/money-making', (req, res) => sendList(req, res, trainingListByPath.get('/money-making')))
  }

  // Skill guide maps (/guides, /guides/farming): the spots, what each needs and how to reach it, as text, from the same data the page draws (see
  // src/data/guides/pages.js). The map itself is drawn by the app once it loads.
  if (guidePages.length) {
    const li = (g) => `<li><b>${escapeHtml(g.name)}</b> (${escapeHtml(g.region)})${g.summary ? `: ${escapeHtml(g.summary)}` : ''}${g.needs ? `. Needs ${escapeHtml(g.needs)}` : ''}${g.reach.length ? `. Getting there: ${escapeHtml(g.reach.join('; '))}` : ''}${g.note ? `. ${escapeHtml(g.note)}` : ''}</li>`
    const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${item}` })) })
    const webPage = (name, url, description) => ({ '@context': 'https://schema.org', '@type': 'WebPage', name, url, description, isPartOf: { '@type': 'WebSite', name: 'TickGains', url: SITE_URL } })

    app.get('/guides', (req, res) => {
      const description = 'Where to train each OSRS skill on a map, which spots your account can use, and what each gives at your level.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'OSRS Skill Guide Maps | TickGains',
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/guides`,
          jsonLd: [webPage('OSRS skill guide maps', `${SITE_URL}/guides`, description), crumbs([['Skill guide maps', '/guides']])],
          bodyHtml: `<main><h1>OSRS skill guide maps</h1><p>${escapeHtml(description)}</p><ul>${guidePages.map((g) => `<li><a href="${g.path}">${escapeHtml(g.h1)}</a>: ${escapeHtml(g.lead)}</li>`).join('')}</ul><p><a href="/planner">Account Planner</a> · <a href="/methods">Training methods</a> · <a href="/calculators">Skill calculators</a></p></main>`,
        }),
      )
    })

    // The map of every skill's spots together (it is not a skill's guide, so it must come before /guides/:skill).
    app.get('/guides/all', (req, res) => {
      const title = 'OSRS Training Locations Map: Every Skill Spot | TickGains'
      const description = 'Every OSRS training spot from Farming, Agility, Mining, Woodcutting, Fishing, Hunter, Thieving and Runecraft on one map: search, filter by what you can use, and compare XP and GP an hour.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title,
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/guides/all`,
          jsonLd: [webPage('OSRS training locations map', `${SITE_URL}/guides/all`, description), crumbs([['Skill guide maps', '/guides'], ['All locations', '/guides/all']])],
          bodyHtml: `<main><h1>OSRS training locations map</h1><p>${escapeHtml(description)}</p>${guidePages.map((g) => `<h2><a href="${g.path}">${escapeHtml(g.skill)}</a></h2><ul>${g.spots.map(li).join('')}</ul>`).join('')}<p><a href="/guides">All skill guide maps</a> · <a href="/planner">Account Planner</a></p></main>`,
        }),
      )
    })

    app.get('/guides/:skill', (req, res) => {
      const page = guidePageBySlug.get(String(req.params.skill).toLowerCase())
      if (!page) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      if (req.params.skill !== page.slug) return res.redirect(301, keepQuery(req, page.path))
      const pageUrl = `${SITE_URL}${page.path}`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${page.title} | TickGains`,
          description: page.description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [webPage(page.title, pageUrl, page.description), crumbs([['Skill guide maps', '/guides'], [page.skill, page.path]])],
          bodyHtml: `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.lead)}</p><h2>Every spot</h2><ul>${page.spots.map(li).join('')}</ul>${page.also.length ? `<h2>Not on the map yet</h2><ul>${page.also.map(li).join('')}</ul>` : ''}${
            page.routes.length ? `<h2>Suggested runs</h2>${page.routes.map((r) => `<h3>${escapeHtml(r.name)}</h3><p>${escapeHtml(r.blurb)} Stops in order: ${escapeHtml(r.stops.join(', '))}.</p>`).join('')}` : ''
          }<p><a href="/guides">All skill guide maps</a> · <a href="/methods/${page.slug}">${escapeHtml(page.skill)} training methods</a> · <a href="/planner">Account Planner</a></p></main>`,
        }),
      )
    })
  }

  // The Clans page and each clan's page get their title and description in the HTML itself (they are in the sitemap), not only
  // after the app has loaded. Every clan is listed, so these are indexable.
  app.get('/clans', (req, res) => {
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: 'OSRS Clans: XP Competitions and Weekly Leaders | TickGains',
        description: 'Old School RuneScape clans on TickGains: XP competitions, weekly leaders and who is on top. Start a clan and invite your friends.',
        imageUrl: `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}/clans`,
        bodyHtml: pageBody('OSRS Clans and XP Competitions', ['Old School RuneScape clans on TickGains: XP competitions, weekly leaders and who is on top. Start a clan and invite your friends.'], '/clans'),
      }),
    )
  })

  // Grand Exchange prices. The list page is indexable; each item has its own page with the live price in its title and description.
  const gp = (v) => (v == null ? 'no price yet' : `${Number(v).toLocaleString('en-US')} gp`)
  const signed = (v) => (v == null ? null : `${v > 0 ? '+' : ''}${v}%`)
  app.get('/items', async (req, res, next) => {
    try {
      const description = 'Live Old School RuneScape Grand Exchange prices for every tradeable item, with price history, trends, buy limits and flipping margins after tax.'
      let list = ''
      try {
        const { items } = await getItemIndex()
        list = `<ul>${pickMovers(items, 'traded', { limit: 100 }).map((i) => `<li><a href="/items/${i.slug}">${escapeHtml(i.name)}</a>: ${gp(i.price)}</li>`).join('')}</ul>`
      } catch {
        /* the page still works without the list */
      }
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'OSRS Grand Exchange Prices and Trends | TickGains',
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/items`,
          bodyHtml: `<main><h1>OSRS Grand Exchange prices</h1><p>${escapeHtml(description)}</p>${list}</main>`,
        }),
      )
    } catch (err) {
      next(err)
    }
  })
  app.get('/items/:slug', async (req, res, next) => {
    try {
      const wanted = String(req.params.slug)
      const item = /^[A-Za-z0-9-]{1,120}$/.test(wanted) ? await getItemPage(wanted.toLowerCase()) : null
      // An address with no item still gets the app (it shows "no such item"), but as a 404 so search engines drop it.
      if (!item) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      // One address per item: a capitalised copy of it goes to the lower-case one.
      if (wanted !== item.slug) return res.redirect(301, keepQuery(req, `/items/${item.slug}`))
      const pageUrl = `${SITE_URL}/items/${item.slug}`
      const extra = itemPages[String(item.name).toLowerCase()] || null
      const hasFlip = item.high != null && item.low != null
      const bits = [`${item.name} Grand Exchange price: ${gp(item.price)}${hasFlip ? ` (buy ${gp(item.high)}, sell ${gp(item.low)})` : ''}.`]
      if (item.limit) bits.push(`Buy limit ${item.limit.toLocaleString('en-US')}.`)
      if (item.change7 != null) bits.push(`${signed(item.change7)} in 7 days.`)
      bits.push(extra?.uses ? 'Live OSRS price and history, a flip calculator after tax, and what it is used for in training.' : 'Live OSRS price, history and a flip calculator after tax.')
      const description = bits.join(' ')
      // Related items link only when the item list knows their address, so no link is ever broken.
      const index = await getItemIndex().catch(() => null)
      const slugByName = new Map((index?.items || []).map((i) => [String(i.name).toLowerCase(), i.slug]))
      const linked = (names) => (names || []).map((n) => ({ name: n, slug: slugByName.get(n.toLowerCase()) })).filter((r) => r.slug && r.slug !== item.slug)
      // Items the site knows go with this one; for the rest, ones with a like name, so every item page leads on to others.
      const known = linked(extra?.related)
      const related = known.length ? known : linked(item.similar)
      const list = (rows) => `<ul>${rows.join('')}</ul>`
      const when = priceTime(item.updatedAt)
      const sections = [
        `<h2>${escapeHtml(item.name)} price and figures</h2><table><tbody>${itemFigures(item).map(([k, v]) => `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('')}</tbody></table>${when ? `<p>Prices as of <time datetime="${escapeHtml(item.updatedAt)}">${when}</time>, from the OSRS Wiki real-time prices.</p>` : ''}`,
        `<h2>Flip calculator</h2><p>Work out profit on ${escapeHtml(item.name)} after the Grand Exchange tax: 2% of each sale, rounded down, at most 5,000,000 an item${hasFlip ? `, from today's buy price of ${gp(item.high)} and sell price of ${gp(item.low)}` : ''}. Offers may not fill, so profit is not guaranteed.</p>`,
        extra?.lines?.length ? `<h2>Uses and sources</h2>${list(extra.lines.map((l) => `<li>${escapeHtml(l)}</li>`))}` : '',
        extra?.links?.length ? `<h2>Training methods and maps</h2>${list(extra.links.map((l) => `<li><a href="${l.path}">${escapeHtml(l.text)}</a></li>`))}` : '',
        item.faq.length ? `<h2>Common questions</h2>${item.faq.map((f) => `<h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p>`).join('')}` : '',
        related.length ? `<h2>${known.length ? 'Related' : 'Similar'} items</h2>${list(related.map((r) => `<li><a href="/items/${r.slug}">${escapeHtml(r.name)}</a></li>`))}` : '',
      ].join('')
      // The category is only a label (it has no page of its own), so it is not a crumb: Google needs an address for every crumb but the last.
      const crumbs = breadcrumbList([
        { name: 'Grand Exchange', url: `${SITE_URL}/items` },
        { name: item.name, url: pageUrl },
      ])
      const body = pageBody(`${item.name} – OSRS Grand Exchange`, [description, item.examine].filter(Boolean), '/items').replace('<nav>', `${sections}<nav>`)
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${item.name} OSRS GE Price${extra?.uses ? ', Uses' : ''}${hasFlip ? ' & Flip Calculator' : ' & History'} | TickGains`,
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: [
            { '@context': 'https://schema.org', '@type': 'WebPage', name: `${item.name} price on the OSRS Grand Exchange`, url: pageUrl, description, dateModified: item.updatedAt || undefined, about: { '@type': 'Thing', name: item.name, description: item.examine || undefined } },
            ...(item.faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: item.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
            crumbs,
          ],
          bodyHtml: body,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A clan's year in review, with its picture baked into the HTML so the link unfurls in Discord, X and Reddit. Not indexed: it is for sharing.
  app.get('/clans/:slug/wrapped', async (req, res, next) => {
    try {
      const clan = await getClanSeo(req.params.slug)
      if (!clan) return res.sendFile(path.join(distPath, 'index.html'))
      const year = clanWrappedYear(req.query.year)
      const wrapped = await getClanWrapped({ id: clan.id, slug: clan.slug, name: clan.name }, year)
      const slug = encodeURIComponent(clan.slug)
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${clan.name} Clan Wrapped ${year} | TickGains`,
          description: wrapped ? `${clanWrappedLine(wrapped)} See the top gainers, most trained skills and biggest bosses.` : `${clan.name}'s ${year} on TickGains.`,
          imageUrl: wrapped ? `${SITE_URL}/api/clans/${slug}/wrapped/image.png?year=${year}&v=${Math.round(wrapped.totalXp / 1e5)}` : `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/clans/${slug}/wrapped?year=${year}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  app.get('/clans/:slug', async (req, res, next) => {
    try {
      // /clans/mine and /clans/new are app pages, not clans.
      if (['mine', 'new'].includes(req.params.slug)) return res.sendFile(path.join(distPath, 'index.html'))
      const clan = await getClanSeo(req.params.slug)
      if (!clan) return res.status(404).sendFile(path.join(distPath, 'index.html'))
      const pageUrl = `${SITE_URL}/clans/${encodeURIComponent(clan.slug)}`
      const people = `${clan.memberCount} member${clan.memberCount === 1 ? '' : 's'}`
      let description = `${clan.name} is an Old School RuneScape clan on TickGains with ${people}.`
      if (clan.description) description += ` ${clan.description}${/[.!?]$/.test(clan.description) ? '' : '.'}`
      if (clan.members.length) description += ` Members include ${clan.members.join(', ')}.`
      description += ' See its XP competitions and weekly leaders.'
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${clan.name} | OSRS Clan | TickGains`,
          description,
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl,
          jsonLd: { '@context': 'https://schema.org', '@type': 'Organization', name: clan.name, url: pageUrl, description: clan.description || undefined },
          bodyHtml: pageBody(`${clan.name}, an OSRS clan`, [description], '/clans'),
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A clan invite link, with its picture baked into the HTML so it unfurls in Discord, X and Reddit. Never indexed: the link is
  // the invitation.
  app.get('/join/:token', async (req, res, next) => {
    try {
      const data = await getInviteCardData(req.params.token)
      if (!data) return res.sendFile(path.join(distPath, 'index.html'))
      const token = encodeURIComponent(req.params.token)
      const open = data.competitions[0]
      const version = `${data.memberCount}-${open ? open.id : 0}`
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `Join ${data.name} on TickGains`,
          description: describeInvite(data),
          imageUrl: `${SITE_URL}/api/clans/invite/${token}/image.png?v=${version}`,
          pageUrl: `${SITE_URL}/join/${token}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // A competition link, with its picture baked into the HTML so it unfurls in Discord, X and Reddit showing who is leading (or who won). The picture's
  // address carries what the standing was, so a chat fetches a fresh one when something moved.
  app.get('/competitions/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id)
      const data = Number.isInteger(id) ? await getCompetitionShareData(id) : null
      if (!data) return res.sendFile(path.join(distPath, 'index.html'))
      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${data.title} | ${data.clanName} | TickGains`,
          description: data.description,
          imageUrl: `${SITE_URL}/api/competitions/${id}/image.png?v=${encodeURIComponent(data.cacheKey)}`,
          pageUrl: `${SITE_URL}/competitions/${id}`,
          noindex: true,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // Campfires, and one skill's fire. A shared fire (?player=) unfurls into the picture of today's fire with that player's part on it.
  app.get(['/campfires', '/campfires/:skill'], (req, res) => {
    const skill = SKILL_NAMES.find((s) => s.toLowerCase() === String(req.params.skill || '').toLowerCase())
    const player = typeof req.query.player === 'string' && /^[A-Za-z0-9 _-]{1,12}$/.test(req.query.player.trim()) ? req.query.player.trim() : ''
    const title = skill ? (player ? `${player} at the ${skill} fire | TickGains` : `The ${skill} fire | TickGains`) : 'OSRS Campfires: what everyone is training today | TickGains'
    const description = skill
      ? `See who has trained ${skill} today in Old School RuneScape and how big their fire has grown on TickGains.`
      : 'Every skill trained today has a campfire, and the more XP it gets, the bigger it burns. See who is around each fire, follow them and warm your hands.'
    const pagePath = skill ? `/campfires/${skill.toLowerCase()}` : '/campfires'
    // A shared Firekeeper (?winner=day) unfurls into the picture of how that day's fire ended.
    const won = skill && /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.winner || '')) ? String(req.query.winner) : ''
    const wonOn = won && !Number.isNaN(Date.parse(`${won}T12:00:00Z`)) ? new Date(`${won}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }) : ''
    const fireImage = player ? `?player=${encodeURIComponent(player)}` : ''
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: wonOn ? `The ${skill} Firekeeper, ${wonOn} | TickGains` : title,
        description: wonOn ? `See who kept the ${skill} fire on ${wonOn}, and who is on top of it today.` : description,
        imageUrl: wonOn ? `${SITE_URL}/api/campfires/results/${won}/card.png?skill=${skill.toLowerCase()}` : skill ? `${SITE_URL}/api/campfires/${skill.toLowerCase()}/card.png${fireImage}` : `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}${pagePath}`,
        noindex: Boolean(player || wonOn),
        bodyHtml: pageBody(skill ? `The ${skill} fire` : 'Campfires', [description], '/campfires'),
      }),
    )
  })

  app.get('/discover', (req, res) => {
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title: 'Discover OSRS Players | TickGains',
        description: 'Discover tracked Old School RuneScape players: recent 99s, top XP gains this week and month, and players closing in on max.',
        imageUrl: `${SITE_URL}/og-default.png`,
        pageUrl: `${SITE_URL}/discover`,
        // Only the top of the page: the player list is far bigger, and waits until the top is on screen.
        preloadData: ['/api/discover?part=top', '/api/stats/daily-xp?days=14'],
        jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Discover OSRS Players', url: `${SITE_URL}/discover`, description: 'Tracked Old School RuneScape players: recent 99s, top XP gains and players closing in on max.', isPartOf: { '@type': 'WebSite', name: 'TickGains', url: `${SITE_URL}/` } },
        bodyHtml: pageBody(
          'Discover OSRS Players',
          [
            'Discover tracked Old School RuneScape players: recent 99s, top XP gains this week and month, and players closing in on max.',
            'Every number here comes from hourly hiscores snapshots. Most improved compares a player\'s last week with their previous four-week average, trending shows who is being looked at, and the live feed shows level-ups and milestones as they happen.',
          ],
          '/discover',
        ),
      }),
    )
  })

  // The planner's title/description are baked into the HTML for crawlers and
  // link unfurls; parameterized plan URLs share the same page (the client
  // marks those noindex).
  app.get(['/planner', '/planner/new'], (req, res) => {
    // A planner link that carries goals (a shared plan) says what the plan is: the skills, levels and, when the link has them, hours and gp, with a
    // picture drawn from the same link. The bare page keeps the generic text. Everything read from the address is validated (utils/planLink.js)
    // and escaped by injectCardMeta, it is user-controlled text that ends up in HTML meta.
    const plan = parsePlanLink(req.query)
    let title = 'OSRS Account Planner & XP Calculator | TickGains'
    let description =
      'Plan your Old School RuneScape skill goals. Calculate XP remaining, training hours, and GP costs using your OSRS username. Free OSRS account planner.'
    let imageUrl = `${SITE_URL}/og-planner.png`
    let pageUrl = `${SITE_URL}/planner`
    if (plan) {
      ;({ title, description } = planLinkText(plan))
      // Only the parts of the address the plan is made of go into the picture's address.
      const qs = new URLSearchParams()
      for (const key of ['g', 'h', 'u', 'sh', 'sd', 'sg', 'm', 'i', 'ik', 'bd', 'hw']) if (typeof req.query[key] === 'string' && req.query[key]) qs.set(key, req.query[key].slice(0, 2000))
      imageUrl = `${SITE_URL}/api/plans/link-card.png?${qs.toString()}`
      pageUrl = `${SITE_URL}/planner/new?${qs.toString()}`
    }
    res.send(
      injectCardMeta(indexHtmlTemplate, {
        title,
        description,
        imageUrl,
        pageUrl,
        noindex: Boolean(plan),
        jsonLd: plan
          ? undefined
          : {
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'TickGains Account Planner',
              url: `${SITE_URL}/planner`,
              description,
              applicationCategory: 'GameApplication',
              operatingSystem: 'Any',
              isAccessibleForFree: true,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
        bodyHtml: plan
          ? undefined
          : pageBody(
              'OSRS Account Planner and XP Calculator',
              [
                description,
                'How it works: set a target level or XP for any skill, or start from a ready-made plan such as a max cape, and the planner builds a training route. It picks a method for each stretch of levels from real training methods, adds up the hours and the gp, and lays the days out on a calendar for the hours you can play.',
                'Choose a strategy: the fastest route, the cheapest, a balanced one or the most AFK, or pick the method for any levels yourself. Enter your username and every goal starts from your own stats. Methods that need a quest, a diary or an item are skipped until you say you have them.',
                'Farming is planned by the calendar, because crops take hours or days to grow: say which crops you grow and how many runs a day you do on each kind of patch. Plans can be saved, shared by link and opened by anyone, with no sign-up.',
              ],
              '/planner',
            ),
      }),
    )
  })

  app.get('/player/:username/card/weekly', async (req, res, next) => {
    try {
      const player = await getPlayerByUsername(req.params.username, wantedMode(req))
      if (!player) return res.sendFile(path.join(distPath, 'index.html'))

      const skill = req.query.skill
      const period = normalizePeriod(req.query.period)
      const data = await getWeeklyCardData(player.id, skill, period)
      const qs = new URLSearchParams()
      if (data && data.skill !== 'Overall') qs.set('skill', data.skill)
      if (period !== 'week') qs.set('period', period)
      if (player.mode === 'hardcore') qs.set('mode', 'hardcore')
      const skillQuery = qs.toString() ? `?${qs.toString()}` : ''
      const pageUrl = `${SITE_URL}/player/${encodeURIComponent(player.username)}/card/weekly${skillQuery}`
      const imageUrl = `${SITE_URL}/api/players/${encodeURIComponent(player.username)}/card/weekly/image.png${skillQuery}`
      const skillLabel = data && data.skill !== 'Overall' ? ` ${data.skill}` : ''
      const description = data
        ? `${player.displayName} gained ${formatXp(data.xpGained)}${skillLabel} XP ${PERIOD_PHRASE[period]} on TickGains.`
        : `${player.displayName}'s OSRS progress on TickGains.`

      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${player.displayName}'s ${PERIOD_ADJ[period]}${skillLabel} XP Gains | TickGains`,
          description,
          imageUrl,
          pageUrl,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  app.get('/player/:username/card/weekly/:slug', async (req, res, next) => {
    try {
      const card = await getFrozenCard(req.params.slug)
      if (!card) return res.sendFile(path.join(distPath, 'index.html'))

      const pageUrl = `${SITE_URL}/player/${encodeURIComponent(card.username)}/card/weekly/${card.slug}`
      const imageUrl = `${SITE_URL}/api/cards/${card.slug}/image.png`
      const skillLabel = card.skill && card.skill !== 'Overall' ? ` ${card.skill}` : ''
      const cardPeriod = normalizePeriod(card.period)
      const description = `${card.displayName} gained ${formatXp(card.xpGained)}${skillLabel} XP ${PERIOD_PHRASE_PAST[cardPeriod]} on TickGains.`

      res.send(
        injectCardMeta(indexHtmlTemplate, {
          title: `${card.displayName}'s ${PERIOD_ADJ[cardPeriod]}${skillLabel} XP Gains | TickGains`,
          description,
          imageUrl,
          pageUrl,
        }),
      )
    } catch (err) {
      next(err)
    }
  })

  // Built files have a hash in their name, so they never change and can be cached for good. index.html is the one
  // file that points at the current hashes, so it must always be re-checked, otherwise a browser keeps asking for
  // files from an older deploy.
  // The JS and CSS were compressed when the site was built: they go out as they are, without being compressed again for each visitor.
  app.use(precompressedAssets(distPath))
  app.use(
    express.static(distPath, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable')
        else if (filePath.endsWith('.html')) res.set('Cache-Control', 'no-cache')
      },
    }),
  )
  // A built file this server does not have comes from another recent deploy (see utils/buildAssets.js). One that is nowhere must be a real 404:
  // answering with index.html and a 200 makes the browser treat HTML as JavaScript and hides the cause from the app.
  app.get(/^\/assets\/.*/, buildAssetFallback(pool))
  // SPA fallback: any non-API GET (e.g. /players/3) resolves client-side,
  // so it all serves the same index.html.
  app.get(/^(?!\/api\/).*/, (req, res) => {
    res.set('Cache-Control', 'no-cache')
    // An address the app has no page for is a real 404 (the app still draws its "not found" page), and is kept out of search results.
    if (!isKnownRoute(req.path)) {
      return res.status(404).send(
        injectCardMeta(indexHtmlTemplate, {
          title: 'Page not found | TickGains',
          description: 'This page does not exist on TickGains.',
          imageUrl: `${SITE_URL}/og-default.png`,
          pageUrl: `${SITE_URL}/`,
          noindex: true,
        }),
      )
    }
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

app.use((err, req, res, next) => {
  // A picture nobody is waiting for any more (499) is dropped quietly; a busy drawing queue (503) says so instead of looking like a crash.
  if (err.status === 499) return res.end()
  if (err.status === 503) {
    res.set('Retry-After', '30')
    return res.status(503).json({ error: err.message })
  }
  console.error(err)
  res.status(500).json({ error: 'Something went wrong.' })
})

// Saved before taking traffic: during a deploy the server still running must be able to find this build's files the moment a page asks for them.
// (Only the built site in production; a slow database never holds up the start for long.)
if (runsWeb() && distExists && process.env.NODE_ENV === 'production') {
  const saving = publishBuildAssets(path.join(distPath, 'assets'), pool)
    .then((n) => console.log(`[assets] saved ${n} new files for other servers`))
    .catch((err) => console.error(`[assets] could not save this build: ${err.message}`))
  await Promise.race([saving, new Promise((resolve) => setTimeout(resolve, 20_000).unref())])
}

// Discover is built from every tracked player, which takes over a minute when nothing is kept yet. A new server builds it before it starts listening,
// so during a deploy the old server keeps answering until this one has the page ready, and the first visitor after a deploy never waits for it.
// If it is slow or fails the server starts anyway (the first request then builds it, as before).
if (runsWeb()) {
  const startedAt = Date.now()
  const warming = getDiscover({ wait: true }).then(
    () => console.log(`[warm] Discover ready in ${Math.round((Date.now() - startedAt) / 1000)}s`),
    (err) => console.error(`[warm] Discover could not be built ahead: ${err.message}`),
  )
  await Promise.race([warming, new Promise((resolve) => setTimeout(resolve, 150_000))])
}

const port = process.env.PORT || 4000
console.log(`[role] ${processRole()}`)
// A worker has no visitors, so it does not listen for any.
const server = runsWeb()
  ? app.listen(port, () => {
      console.log(`TickGains API listening on http://localhost:${port}`)
      if (!distExists) console.log('(no dist/ build found, run `npm run build` at the repo root to serve the frontend too)')
    })
  : null

// A deploy stops this server with a signal. A Wise Old Man history import running at that moment finishes its current page and leaves its place
// saved, and no new one starts, so the next server carries on from there (resumeWomImports, below). Render waits about 30 seconds before it kills us.
let closing = false
async function shutDown(signal) {
  if (closing) return
  closing = true
  console.log(`[shutdown] ${signal}: stopping history imports at a safe point`)
  server?.close()
  const clean = await stopWomImports(20_000).catch(() => false)
  console.log(`[shutdown] ${clean ? 'history imports stopped' : 'history imports did not stop in time'}`)
  process.exit(0)
}
process.on('SIGTERM', () => shutDown('SIGTERM'))
process.on('SIGINT', () => shutDown('SIGINT'))

loadWatch.start()
if (runsJobs()) {
  startScheduler()
  startCompetitionJob()
  startBingoJob()
  startClanImportJob()
  startClanDiscordJob()
  startClanActivityJob()
  startEventsPurgeJob()
  startWrappedStandingsJob()
  startTwinCurvesJob()
  startClaimReminderJob()
  startClaimNudgeJob()
  startGePricesJob()
  // A Wise Old Man history import cut off by a restart carries on, one at a time, instead of leaving the player on "importing". Not straight
  // away: during a deploy the old server may still be finishing its current page. A player is locked while it is imported (players.service.js), so the
  // two can never import the same one; one found locked is looked at again a few seconds later.
  setTimeout(() => resumeWomImports().catch((err) => console.error('[wom] resume failed:', err)), 10_000).unref()
  // Reconstruct achievements/milestones for players tracked before they existed (idempotent).
  backfillAllMilestones().catch((err) => console.error('[milestones] backfill failed:', err))
}
// On its own, the worker leaves a note of what it is doing for the web service's admin report (see services/workerState.service.js).
if (processRole() === 'worker') startWorkerStatePublisher()
if (runsWeb()) {
  // Warm the cached homepage/Discover data so the first visitor doesn't pay for it. Discover's standout years read everyone's year, so they
  // are built after it rather than beside it.
  getHome()
    .catch(() => {})
    .then(() => getWrappedHighlights())
    .catch(() => {})
  // The XP chart's totals (the days that are over, and the last few) are worked out here too, so opening it never waits for them.
  warmDailyXp().catch(() => {})
}
