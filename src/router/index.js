import { plainTitle } from '@/utils/titleCount'
import { START_LOCATION, createRouter, createWebHistory } from 'vue-router'
import { nextTick } from 'vue'
import { isInternalTraffic, track } from '@/utils/analytics'
import { setActivePage } from '@/utils/activeTime'
import { logEvent } from '@/utils/eventLog'
import { statsApi } from '@/api/stats'
import { claimVisit, referrerHost, referrerSource, sharedLinkItem, sharedLinkKind, utmTag } from '@/utils/shareEvents'
import { rememberArrival } from '@/utils/guideTrack'
import { isStaleChunkError, reloadForNewVersion } from '@/utils/staleDeploy'
import { updateOnNavigate } from '@/composables/useNewVersion'
import { useRivals } from '@/composables/useRivals'
import { authReady, useAuth } from '@/composables/useAuth'
import { openAuthModal } from '@/composables/useAuthModal'

// Whether any item is being chased on this device (read straight from storage: the router is set up before the composables run).
function chasingItems() {
  try {
    return (JSON.parse(localStorage.getItem('tickgains-item-goals-v1') || '[]') || []).length > 0
  } catch {
    return false
  }
}

const routes = [
  {
    path: '/',
    name: 'players',
    // Signed in: the dashboard. Everyone else: the welcome page.
    component: () => import('@/views/HomeGate.vue'),
  },
  { path: '/about', name: 'about', component: () => import('@/views/AboutView.vue') },
  { path: '/restore', name: 'restore', component: () => import('@/views/RestoreView.vue') },
  { path: '/quests', name: 'quests', component: () => import('@/views/TrackerView.vue') },
  { path: '/quests/route/:slug', name: 'questRoute', component: () => import('@/views/QuestRouteView.vue') },
  { path: '/quests/all', name: 'questAll', component: () => import('@/views/QuestPagesView.vue') },
  { path: '/quests/xp/:skill?', name: 'questXp', component: () => import('@/views/QuestPagesView.vue') },
  { path: '/quests/:slug', name: 'questPage', component: () => import('@/views/QuestPagesView.vue') },
  { path: '/release-notes', name: 'releaseNotes', component: () => import('@/views/ReleaseNotesView.vue') },
  { path: '/privacy', name: 'privacy', component: () => import('@/views/PrivacyView.vue') },
  { path: '/terms', name: 'terms', component: () => import('@/views/TermsView.vue') },
  { path: '/contact', name: 'contact', component: () => import('@/views/ContactView.vue') },
  { path: '/unsubscribe', name: 'unsubscribe', component: () => import('@/views/UnsubscribeView.vue') },
  {
    path: '/discover',
    name: 'discover',
    component: () => import('@/views/DiscoverView.vue'),
  },
  // Search landing pages: the XP table, and whole-account plan guides that open in the planner.
  // Development only: a preview of the level 99 celebration, and of the History highlights for a maxed account.
  ...(import.meta.env.DEV ? [{ path: '/dev/history', name: 'historyPreview', component: () => import('@/views/HistoryPreview.vue') }] : []),
  ...(import.meta.env.DEV ? [{ path: '/dev/level-99', name: 'level99Preview', component: () => import('@/views/Level99Preview.vue') }] : []),
  { path: '/osrs-xp-table', name: 'xpTable', component: () => import('@/views/XpTableView.vue') },
  { path: '/methods/:skill?/:id?', name: 'methods', component: () => import('@/views/MethodsView.vue') },
  { path: '/guides/:skill?', name: 'guides', component: () => import('@/views/GuidesView.vue') },
  { path: '/afk/:topic?', name: 'afk', component: () => import('@/views/TrainingListView.vue') },
  { path: '/money-making', name: 'moneyMaking', component: () => import('@/views/TrainingListView.vue') },
  { path: '/plans', name: 'planGuides', component: () => import('@/views/PlanGuidesView.vue') },
  { path: '/plans/:slug', name: 'planGuide', component: () => import('@/views/PlanGuideView.vue') },
  { path: '/rankings/:slug', name: 'ranking', component: () => import('@/views/RankingView.vue') },
  { path: '/vs/:slug?', name: 'comparison', component: () => import('@/views/ComparisonView.vue') },
  { path: '/items', name: 'items', component: () => import('@/views/ItemsView.vue') },
  { path: '/items/:slug', name: 'item', component: () => import('@/views/ItemView.vue') },
  { path: '/calculators', name: 'calculators', component: () => import('@/views/CalculatorsView.vue') },
  { path: '/calculators/:skill', name: 'skillCalculator', component: () => import('@/views/SkillCalculatorView.vue') },
  { path: '/calculators/:skill/:goal', name: 'skillGoalCalculator', component: () => import('@/views/SkillGoalView.vue') },
  // Every skill trained today has a campfire; /campfires/mining opens on that one.
  { path: '/campfires/:skill?', name: 'campfires', component: () => import('@/views/CampfiresView.vue') },
  {
    path: '/leaderboard',
    name: 'leaderboard',
    component: () => import('@/views/LeaderboardView.vue'),
  },
  // A challenge link from a friend. With your own name saved it opens the head-to-head straight away, otherwise
  // Compare opens with the challenger filled in and your box waiting.
  {
    path: '/challenge/:username',
    redirect: (to) => {
      const them = to.params.username
      const { me } = useRivals()
      // A challenge from a Hardcore Worlds character (?world=hardcore) compares with that character.
      const hw = to.query.world === 'hardcore' ? { bw: 'hardcore' } : {}
      if (me.value && me.value.toLowerCase() === String(them).toLowerCase() && !hw.bw) return { name: 'playerDetail', params: { username: them } }
      if (me.value) return { name: 'compare', params: { a: me.value, b: them }, query: { from: 'challenge', ...hw } }
      return { name: 'compare', query: { vs: them, from: 'challenge', ...hw } }
    },
  },
  // An invite link from a claimed player. The same as a challenge link, but it opens a friendly "invited you" banner instead of a dare.
  {
    path: '/invite/:username',
    redirect: (to) => {
      const them = to.params.username
      const { me } = useRivals()
      const hw = to.query.world === 'hardcore' ? { bw: 'hardcore' } : {}
      if (me.value && me.value.toLowerCase() === String(them).toLowerCase() && !hw.bw) return { name: 'playerDetail', params: { username: them } }
      if (me.value) return { name: 'compare', params: { a: me.value, b: them }, query: { from: 'invite', ...hw } }
      return { name: 'compare', query: { vs: them, from: 'invite', ...hw } }
    },
  },
  // Accounts. Logging in, signing up and resetting a password share one view; the account page needs a login.
  { path: '/login', name: 'login', component: () => import('@/views/AuthView.vue'), props: { mode: 'login' }, meta: { guestOnly: true } },
  { path: '/signup', name: 'signup', component: () => import('@/views/AuthView.vue'), props: { mode: 'signup' }, meta: { guestOnly: true } },
  { path: '/forgot-password', name: 'forgotPassword', component: () => import('@/views/AuthView.vue'), props: { mode: 'forgot' } },
  { path: '/reset-password', name: 'resetPassword', component: () => import('@/views/AuthView.vue'), props: { mode: 'reset' } },
  { path: '/verify-email', name: 'verifyEmail', component: () => import('@/views/AuthView.vue'), props: { mode: 'verify' } },
  { path: '/admin/claims', name: 'adminClaims', component: () => import('@/views/AdminClaimsView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/admin/plans/view/:ref', name: 'adminPlanView', component: () => import('@/views/SharedPlanView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/admin/plans', name: 'adminPlans', component: () => import('@/views/AdminPlansView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/admin/players', name: 'adminPlayers', component: () => import('@/views/AdminPlayersView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/admin/users', name: 'adminUsers', component: () => import('@/views/AdminUsersView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  { path: '/admin/stats', name: 'adminStats', component: () => import('@/views/StatisticsView.vue'), meta: { requiresAuth: true, requiresAdmin: true } },
  // Clans: a clan or friends running XP competitions. The Clans page is open to everyone; making one needs an account, and viewing a clan and joining
  // through an invite link does not.
  { path: '/clans', name: 'clans', component: () => import('@/views/ClansView.vue') },
  { path: '/clans/mine', name: 'myClans', component: () => import('@/views/MyClansView.vue'), meta: { requiresAuth: true, authReason: 'Log in to see the clans you own or belong to.' } },
  // Starting a clan is a window on the Clans page now; the old address opens it.
  { path: '/clans/new', name: 'clanNew', redirect: { name: 'clans', query: { new: '1' } } },
  { path: '/clans/:slug', name: 'clan', component: () => import('@/views/ClanView.vue') },
  { path: '/clans/:slug/wrapped', name: 'clanWrapped', component: () => import('@/views/ClanWrappedView.vue') },
  { path: '/clans/:slug/bingo/:id', name: 'clanBingo', component: () => import('@/views/ClanBingoView.vue') },
  // Starting a competition or a bingo, on a page of its own.
  { path: '/clans/:slug/start', name: 'clanStart', component: () => import('@/views/ClanStartView.vue'), meta: { requiresAuth: true, authReason: 'Log in to set up your clan.' } },
  { path: '/competitions/:id', name: 'competition', component: () => import('@/views/CompetitionView.vue') },
  { path: '/join/:token', name: 'clanJoin', component: () => import('@/views/ClanJoinView.vue') },
  // You and your friends skill by skill, opened from the Friends window on the home page.
  { path: '/friends', name: 'friendsCompare', component: () => import('@/views/FriendsCompareView.vue'), meta: { requiresAuth: true, authReason: 'Log in to compare yourself with your friends.' } },
  { path: '/account', name: 'account', component: () => import('@/views/AccountView.vue'), meta: { requiresAuth: true, authReason: 'Log in to open your account.' } },
  { path: '/compare/:a?/:b?', name: 'compare', component: () => import('@/views/CompareView.vue') },
  // The planner: /planner is the overview of your plans (or the way to start one), /planner/new starts one, and each saved plan
  // has its own address: /planner/<id>, /planner/<id>/edit, and /planner/<id>/<skill> (a skill's route opened) or
  // /planner/<id>/edit/<skill> (that skill open for editing). All of them are one page that reads the address.
  { path: '/planner', name: 'planner', component: () => import('@/views/PlannerView.vue') },
  { path: '/planner/new', name: 'plannerNew', component: () => import('@/views/PlannerView.vue') },
  // Item goals live on "My plan" now: the old address goes there, or to the items on the start page while there is nothing being chased.
  { path: '/planner/items', name: 'itemGoals', redirect: () => (chasingItems() ? { name: 'planner', hash: '#items' } : { name: 'plannerNew', query: { type: 'items' } }) },
  // One item goal: its odds, your pace and what using it takes.
  { path: '/planner/item/:item', name: 'plannerItem', component: () => import('@/views/ItemGoalView.vue') },
  { path: '/planner/:id', name: 'plannerPlan', component: () => import('@/views/PlannerView.vue') },
  // There is no whole-plan edit page: each skill is edited on the plan's page. The old address goes to the plan.
  { path: '/planner/:id/edit', name: 'plannerEdit', redirect: (to) => ({ name: 'plannerPlan', params: { id: to.params.id } }) },
  { path: '/planner/:id/edit/:skill', name: 'plannerEditSkill', component: () => import('@/views/PlannerView.vue') },
  { path: '/planner/:id/:skill', name: 'plannerSkill', component: () => import('@/views/PlannerView.vue') },
  // A plan someone made public: read-only, no account needed.
  { path: '/plan/:slug', name: 'sharedPlan', component: () => import('@/views/SharedPlanView.vue') },
  {
    path: '/player/:username',
    name: 'playerDetail',
    component: () => import('@/views/PlayerDetailView.vue'),
  },
  // A player's year in review (Wrapped): the server gives the link its summary card, then the story opens.
  // The Wrapped landing page: a link to hand people who want to see their year, with a name box.
  { path: '/wrapped', name: 'wrappedLanding', component: () => import('@/views/WrappedLandingView.vue') },
  // New year's resolutions: pick goals, say how much you play, see if they fit in the year, and post the picture.
  { path: '/resolutions', name: 'resolutions', component: () => import('@/views/ResolutionsView.vue') },
  { path: '/twin/:username?', name: 'twin', component: () => import('@/views/TwinView.vue') },
  { path: '/wrapped/vs/:a/:b?', name: 'wrappedVersus', component: () => import('@/views/WrappedVersusView.vue') },
  { path: '/osrs-wrapped-alternatives', name: 'wrappedAlternatives', component: () => import('@/views/WrappedAlternativesView.vue') },
  // The OSRS bingo maker: what clan bingo is and how to run one, for people searching for it.
  { path: '/osrs-bingo', name: 'osrsBingo', component: () => import('@/views/OsrsBingoView.vue') },
  { path: '/runelite', name: 'runelitePlugin', component: () => import('@/views/RunelitePluginView.vue') },
  { path: '/wise-old-man-clan-import', name: 'clanImport', component: () => import('@/views/ClanImportView.vue') },
  // The front door for a clan's year in review: paste a Wise Old Man group, log in, import, and land on the clan's Wrapped.
  { path: '/clan-wrapped', name: 'clanWrappedLanding', component: () => import('@/views/ClanWrappedLandingView.vue') },
  { path: '/player/:username/wrapped', name: 'wrapped', component: () => import('@/views/WrappedView.vue') },
  // A shared "days as top gainer" link: the server gives it a link preview, then it lands on the profile.
  { path: '/player/:username/top-gainer', redirect: (to) => ({ name: 'playerDetail', params: { username: to.params.username } }) },
  // A shared record link: the server gives it a link preview, then it lands on the profile's Records tab.
  {
    path: '/player/:username/records/:key?',
    redirect: (to) => ({ name: 'playerDetail', params: { username: to.params.username }, query: { tab: 'records', ...(to.params.key ? { record: to.params.key } : {}) } }),
  },
  // A shared goal: the server gives it a link preview, then it lands on the profile's Goals tab.
  {
    path: '/player/:username/goals/:id',
    redirect: (to) => ({ name: 'playerDetail', params: { username: to.params.username }, query: { tab: 'goals', goal: to.params.id } }),
  },
  // Any other shared milestone, in the same way.
  {
    path: '/player/:username/milestone/:key',
    redirect: (to) => ({ name: 'playerDetail', params: { username: to.params.username }, query: to.query.world === 'hardcore' ? { world: 'hardcore' } : {} }),
  },
  // A shared level 99: the server gives it the congratulations card as its preview, then it lands on the profile.
  {
    path: '/player/:username/level-99/:skill',
    redirect: (to) => ({ name: 'playerDetail', params: { username: to.params.username }, query: to.query.world === 'hardcore' ? { world: 'hardcore' } : {} }),
  },
  {
    path: '/player/:username/card/weekly/:slug?',
    name: 'weeklyShareCard',
    component: () => import('@/views/ShareCardView.vue'),
  },
  // Anything else: the server answers these with a 404 status, and this is the page it shows.
  { path: '/:pathMatch(.*)*', name: 'notFound', component: () => import('@/views/NotFoundView.vue') },
]

const AUTH_PAGES = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail']

export function createAppRouter() {
  // The address as it was arrived at, before a redirect inside the app can drop its query (and a link's utm_source with it).
  const arrivedSearch = typeof window === 'undefined' ? '' : window.location.search
  const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from) {
      // Footer links like /#features scroll to their section (below the sticky nav).
      // (A restore link carries a save code after the #, which is not an element to scroll to.)
      // (An item goal's row also has to clear the player bar under the nav.)
      if (to.hash && to.name !== 'restore') return { el: to.hash, top: to.hash.startsWith('#item-') ? 140 : 80, behavior: 'smooth' }
      // Switching between a player's main and Hardcore Worlds character changes only the query: the page stays where it is.
      if (to.name === 'playerDetail' && from.name === 'playerDetail' && to.params.username === from.params.username) return false
      // Opening or closing a skill inside the same plan changes the address but not the page position.
      if (to.params.id && to.params.id === from.params.id) return false
      // The quest and diary tracker keeps its place when its Quests / Diaries tab changes (the tab is in the address).
      if (to.name === 'quests' && from.name === 'quests') return false
      // The resolutions page keeps its choices in the address as they change: the page stays where it is.
      if (to.name === 'resolutions' && from.name === 'resolutions') return false
      // Choosing another leaderboard (the choice is in the address) leaves the page where it is.
      if (to.name === 'leaderboard' && from.name === 'leaderboard') return false
      // Moving the level, run or spot of a skill guide changes only the query: the page stays where it is.
      if (to.name === 'guides' && from.name === 'guides' && to.params.skill === from.params.skill) return false
      // Picking another campfire leaves the page where it is.
      if (to.name === 'campfires' && from.name === 'campfires') return false
      return { top: 0 }
    },
  })

  // Account pages wait for the "who is signed in?" answer so they never flash the wrong state. Only those pages wait;
  // the rest of the site does not depend on it.
  router.beforeEach(async (to, from) => {
    if (!to.meta.requiresAuth && !to.meta.guestOnly) return true
    await authReady()
    const { loggedIn, isAdmin } = useAuth()
    // Inside the app, logging in and signing up open a window over the page the visitor is on; only a link opened fresh (or from an email) shows them as pages.
    const inApp = from !== START_LOCATION && !!from.name && !AUTH_PAGES.includes(from.name)
    if (to.meta.requiresAuth && !loggedIn.value) {
      if (inApp) {
        openAuthModal('login', to.fullPath, to.meta.authReason || 'You need to be logged in to open that page.')
        return false
      }
      return { name: 'login', query: { next: to.fullPath } }
    }
    if (to.meta.requiresAdmin && !isAdmin.value) return { name: 'players' }
    if (to.meta.guestOnly && loggedIn.value) return { name: 'account' }
    if (inApp && (to.name === 'login' || to.name === 'signup')) {
      openAuthModal(to.name)
      return false
    }
    return true
  })

  // The GTM container fires its own page view on the first load; this reports
  // every later in-app navigation (the SPA never reloads the page). In GTM,
  // use a Custom Event trigger on "spa_page_view" for the GA4 page_view tag
  // (or GTM's built-in History Change trigger, not both, to avoid doubles).
  // Seconds on a page are kept against that page, so the time is handed over whenever the page changes (see utils/activeTime.js).
  router.afterEach((to, from, failure) => {
    if (!failure) setActivePage(to.path)
  })
  router.afterEach((to, from, failure) => {
    if (failure || from.name == null) return
    nextTick(() =>
      setTimeout(() => track('spa_page_view', { page_path: to.fullPath, page_title: plainTitle(), route_name: String(to.name || '') }), 0),
    )
  })
  // The site's own count of people arriving through a shared link (a challenge, record, goal, card or plan). Only the page a
  // person lands on counts, never moving around the site, and each kind is counted once a day per browser. Link previews
  // (Discord, X) are fetched by bots that do not run this, so they are not counted.
  router.afterEach((to, from, failure) => {
    if (failure || from !== START_LOCATION || isInternalTraffic()) return
    try {
      // The page a visit starts on, for the site's own record only (the analytics container reports its own first page view). Without
      // it the first page of every visit would be missing from the paths people take.
      const here = { search: arrivedSearch || window.location.search, userAgent: navigator.userAgent }
      const source = referrerSource(document.referrer, window.location.hostname, here)
      const site = referrerHost(document.referrer, window.location.hostname)
      const asked = to.redirectedFrom || to
      const kind = sharedLinkKind(asked.path, asked.query)
      const item = kind ? sharedLinkItem(asked.fullPath || asked.path) : ''
      const tag = utmTag(here.search)
      rememberArrival(source)
      // It also carries where the visit came from, so the owner can see which sites and shared links bring people who stay.
      logEvent('spa_page_view', { page_path: to.fullPath, page_title: plainTitle(), route_name: String(to.name || ''), landing: true, source, ...(site ? { referrer: site } : {}), ...(tag ? { utm_source: tag } : {}), ...(kind ? { link_kind: kind } : {}), ...(item ? { link_item: item } : {}) })
      if (kind && claimVisit(`${kind}:${asked.path}`)) statsApi.visit(kind, source, sharedLinkItem(asked.path)).catch(() => {})
      // Every first visit of the day, so the admin page can say how many people arrive through shared links.
      if (claimVisit('site')) statsApi.visit('site', source, site).catch(() => {})
      // A tagged link is counted by its tag as well, once a day per tag, even when this browser has already visited today.
      if (tag && claimVisit(`utm:${tag}`)) statsApi.visit('utm', source, tag).catch(() => {})
    } catch {
      /* counting must never break navigation */
    }
  })
  // A newer version has been deployed since this tab opened: the next page is loaded fresh from the server, so the old files are never asked for.
  router.beforeEach((to, from) => (updateOnNavigate(to, from) ? false : true))
  // A page whose file is gone after a deploy: load it fresh instead of leaving the tab stuck.
  router.onError((err, to) => {
    if (isStaleChunkError(err)) reloadForNewVersion(to?.fullPath)
  })
  return router
}

export default createAppRouter()
