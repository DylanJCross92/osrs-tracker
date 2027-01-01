// The addresses the app answers to. Anything else is a real 404: the page is still the app (it shows its own "not found"), but with
// a 404 status and noindex, so search engines drop it instead of treating every made-up address as a page of the site.
// A test checks that every path in src/router/index.js is listed here.
export const KNOWN_ROUTES = [
  '/',
  '/about',
  '/restore',
  '/quests',
  '/quests/route/:slug',
  '/quests/all',
  '/quests/xp/:skill?',
  '/quests/:slug',
  '/release-notes',
  '/privacy',
  '/terms',
  '/contact',
  '/unsubscribe',
  '/discover',
  '/osrs-xp-table',
  '/plans',
  '/plans/:slug',
  '/rankings/:slug',
  '/vs/:slug?',
  '/methods/:skill?/:id?',
  '/guides/:skill?',
  '/afk/:topic?',
  '/money-making',
  '/items',
  '/items/:slug',
  '/calculators',
  '/calculators/:skill',
  '/calculators/:skill/:goal',
  '/campfires/:skill?',
  '/leaderboard',
  '/friends',
  '/challenge/:username',
  '/invite/:username',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/admin/claims',
  '/admin/plans/view/:ref',
  '/admin/plans',
  '/admin/players',
  '/admin/users',
  '/admin/stats',
  '/clans',
  '/clans/mine',
  '/clans/new',
  '/clans/:slug',
  '/clans/:slug/bingo/:id',
  '/clans/:slug/wrapped',
  '/clans/:slug/start',
  '/competitions/:id',
  '/join/:token',
  '/account',
  '/compare/:a?/:b?',
  '/planner',
  '/planner/new',
  '/planner/items',
  '/planner/item/:item',
  '/planner/:id',
  '/planner/:id/edit',
  '/planner/:id/edit/:skill',
  '/planner/:id/:skill',
  '/plan/:slug',
  '/wrapped',
  '/resolutions',
  '/twin/:username?',
  '/osrs-wrapped-alternatives',
  '/osrs-bingo',
  '/runelite',
  '/wise-old-man-clan-import',
  '/clan-wrapped',
  '/wrapped/vs/:a/:b?',
  '/player/:username',
  '/player/:username/wrapped',
  '/player/:username/top-gainer',
  '/player/:username/records/:key?',
  '/player/:username/goals/:id',
  '/player/:username/milestone/:key',
  '/player/:username/level-99/:skill',
  '/player/:username/card/weekly/:slug?',
]

/** '/player/:username/records/:key?' as a pattern for a request path. */
function toPattern(route) {
  if (route === '/') return /^\/?$/
  const body = route
    .split('/')
    .filter(Boolean)
    .map((seg) => (seg.endsWith('?') ? '(?:/[^/]+)?' : `/${seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
    .join('')
  return new RegExp(`^${body}/?$`)
}
const PATTERNS = KNOWN_ROUTES.map(toPattern)

export const isKnownRoute = (pathname) => PATTERNS.some((re) => re.test(pathname))

// How specific a route is: the more fixed words and the fewer open parts, the better a match ("/clans/mine" over "/clans/:slug").
const specificity = (route) => route.split('/').filter(Boolean).reduce((n, seg) => n + (seg.startsWith(':') ? (seg.endsWith('?') ? 0 : 1) : 10), 0)
const BY_SPECIFIC = KNOWN_ROUTES.map((route, i) => ({ route, re: PATTERNS[i], score: specificity(route) })).sort((a, b) => b.score - a.score)

/** The page a path is, as the route it matches: "/player/zezima/records/xp" is "/player/:username/records/:key?". Null when no page of the app answers to it. */
export function routeOf(pathname) {
  const path = String(pathname || '/').split(/[?#]/)[0] || '/'
  return BY_SPECIFIC.find((r) => r.re.test(path))?.route ?? null
}
