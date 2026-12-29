import { api } from './client'

export const statsApi = {
  // Anonymous counters, fire and forget.
  share: (kind, method, item) => api.post('/stats/share', { kind, method, ...(item ? { item } : {}) }),
  visit: (kind, source, item) => api.post('/stats/visit', { kind, source, ...(item ? { item } : {}) }),
  // Site owner only: { days, totals, byKind, sources, daily, items: [{ kind, label, item, shares, visits }] }.
  shares: (days = 30) => api.get(`/admin/stats/shares?days=${days}`),
  // Site owner only: { days, totals, kinds: [{ kind, label, sharers, shares, visitors, fresh, signups, claimed, cameBack, pages, ms, ... }], others }.
  shareDrivers: (days = 30) => api.get(`/admin/stats/share-drivers?days=${days}`),
  // Site owner only: { days, labels, growth: [{ key, label, total, added, daily }], unverified, pendingClaims, activeWeek, feed: [{ at, kind, text, detail? }] }.
  overview: (days = 30) => api.get(`/admin/stats/overview?days=${days}`),
  // Site owner only: { generatedAt, online, windows: [{ key, label, people, signedIn, visitors, newAccounts, logins, events, untracked }], hourly: [{ at, people }], areas: [{ route, people, views }] }.
  active: () => api.get('/admin/stats/active'),
  // Site owner only: { generatedAt, counts: { m1, m5, m15, m30 }, minutes: [{ at, people }], people: [{ key, kind, label, sub, signedIn, first, last, page, events, recent }], pages: [{ page, people }], feed: [{ at, name, props, key, label }], untracked }.
  live: () => api.get('/admin/stats/live'),
  // Site owner only, the front of the statistics page: the figures for today and the week, the features and what brings people back.
  home: () => api.get('/admin/stats/home'),
  // { total, scanners, visitors: [{ key, label, sub, last, returning, areas, did, ... }] } for today (1) or 7 days; q searches what they did.
  homeVisitors: (days = 1, q = '') => api.get(`/admin/stats/home/visitors?days=${days}${q ? `&q=${encodeURIComponent(q)}` : ''}`),
  topPages: (days = 7, group = true) => api.get(`/admin/stats/home/pages?days=${days}&group=${group ? 1 : 0}`),
  sharers: (days = 7) => api.get(`/admin/stats/home/sharers?days=${days}`),
  // Site owner only: { days, total, previous, direct, referred, sources: [{ source, label, visits, pct }], sites: [{ site, visits }], daily: [{ day, total, referred }] }.
  traffic: (days = 30) => api.get(`/admin/stats/traffic?days=${days}`),
  // Site owner only: { days, totals: { follows, players, accounts }, players: [{ username, displayName, badge, mode, hasBoth, claimed, followers, added }] }, the 50 most followed first.
  followers: (days = 30) => api.get(`/admin/stats/followers?days=${days}`),
  // Site owner only: every product event with its counts, and one event in detail.
  // Site owner only: the announcement email ({ subject, html, audience, alreadySent, remaining, done, configured, ownSender, run }), a test
  // copy to your own address ({ sentTo }), and the send to the list ({ started, remaining }).
  announcement: (key) => api.get(`/admin/announcements/${key}`),
  announcementTest: (key) => api.post(`/admin/announcements/${key}/test`),
  announcementSend: (key) => api.post(`/admin/announcements/${key}/send`),
  themes: (days = 30) => api.get(`/admin/stats/themes?days=${days}`),
  // Site owner only: how the Discord bot is used. { days, uses, dmUses, servers, people, dmPeople, daily: [{ day, uses }], commands: [{ command, uses }], serverList: [{ guildId, uses, people, lastDay, topCommand, clan }] }.
  discord: (days = 30) => api.get(`/admin/stats/discord?days=${days}`),
  // Site owner only: what is being brought in from Wise Old Man now. { at, allowance: { keyed, minute, hour, day, limits }, history: { running, waiting: [{ playerId, username, displayName, lane, queuedAt, startedAt, snapshots }], waitingTotal, waitingForPeople, waitingForClans, unfinished, failed }, clanImports: [{ id, status, total, added, remaining, skipped, startedAt, finishedAt, groupId, name, slug, historyFilling }] }.
  imports: () => api.get('/admin/stats/imports'),
  events: (days = 30) => api.get(`/admin/stats/events?days=${days}`),
  // Site owner only: { days, labels: ['YYYY-MM-DD'], features: [{ key, total, daily }] }: page views per part of the site (key is the first part of the page address, '' as 'home'), per day.
  features: (days = 90) => api.get(`/admin/stats/features?days=${days}`),
  // Site owner only: { days, labels, day, count, views, pages: [{ path, views, people, daily, dailyPeople, use }] }: visits to each page, day by day,
  // and what people did there (see addPageUse on the server). `day` (one of the labels) ranks that day alone; `q` finds pages by their address;
  // `group` counts alike pages (every profile, every item) as one.
  pages: (days = 30, { day = '', q = '', group = false } = {}) => api.get(`/admin/stats/pages?${new URLSearchParams({ days, ...(day && { day }), ...(q && { q }), ...(group && { group: 1 }) })}`),
  // Site owner only: { days, account, people, visits, areas: [{ key, views, people, ms, avgMs }], actions: [{ name, count, people }] }: what signed-up accounts use and where their time goes.
  accountUsage: (days = 30, account = null) => api.get(`/admin/stats/account-usage?days=${days}${account ? `&account=${account}` : ''}`),
  // Site owner only: the same as accountUsage for everybody, signed in or not. `who` is 'all', 'accounts' or 'visitors'.
  siteUsage: (days = 30, who = 'all') => api.get(`/admin/stats/site-usage?days=${days}&who=${who}`),
  // Site owner only: { total, players: [{ username, displayName, badge, claimed, trackedAt, level, xp }] }, newest first.
  recentPlayers: (limit = 25) => api.get(`/admin/stats/recent-players?limit=${limit}`),
  // Site owner only: { days: [{ day, xp, players }] }, oldest first, ending with today so far.
  dailyXp: (days = 30) => api.get(`/stats/daily-xp?days=${days}`),
  // Site owner only: { days: [{ day, total, added }] }, oldest first, ending today.
  dailyPlayers: (days = 30) => api.get(`/admin/stats/daily-players?days=${days}`),
  // Site owner only: { days: [{ day, active, logins, resumed }] }.
  dailyActive: (days = 30) => api.get(`/admin/stats/daily-active?days=${days}`),
  // Site owner only: { day, accounts: [{ label, sub, email, logins, returned }] } (label is the first claimed player, else the email).
  // Site owner only: { totals, players: [{ key, name, accounts, plans }] }.
  plans: () => api.get('/admin/plans'),
  activeAccounts: (day) => api.get(`/admin/stats/daily-active/${day}`),
  // Site owner only: { days, since, totals, daily, frequency, depth, cohorts, areas, actions, landings }: how many people came, came back and what they did.
  audience: (days = 30) => api.get(`/admin/stats/audience?days=${days}`),
  // Site owner only: the people (accounts and browsers) active lately, and one person's journey in order.
  visitors: (days = 30) => api.get(`/admin/stats/visitors?days=${days}`),
  // Site owner only: the people whose steps match some words: { visitors (with hits and match), capped }.
  searchVisitors: (days, q) => api.get(`/admin/stats/visitor-search?days=${days}&q=${encodeURIComponent(q)}`),
  // Site owner only: the funnels, the paths people take and the insights. days is 7, 30, 90 or 0 for all time.
  funnels: (days = 0, segment = 'all') => api.get(`/admin/stats/funnels?days=${days || 'all'}&segment=${segment}`),
  // Site owner only: where people went after one page: { pages (to pick from), chain, visits, people, next: [{ page, visits, people, pct, medianLabel }], left }.
  // `page` is a route such as /planner/:id and `then` the pages followed after it.
  pageFlow: (days = 0, segment = 'all', page = '', then = []) => api.get(`/admin/stats/page-flow?days=${days || 'all'}&segment=${segment}&page=${encodeURIComponent(page)}&then=${encodeURIComponent(then.join(','))}`),
  // Site owner only: { days, total, accounts: [{ id, email, createdAt, verifiedAt, lastSeen, players, pending, steps, activeDays, team }] }.
  accounts: (days = 30) => api.get(`/admin/stats/accounts?days=${days}`),
  // Site owner only: email one account the claim reminder (confirmed, no claimed player). { ok, email, sentAt }.
  sendClaimEmail: (id) => api.post(`/admin/users/${id}/claim-email`, {}),
  // Site owner only: delete an account (not a team account, not your own). { ok, email }.
  deleteAccount: (id) => api.post(`/admin/users/${id}/delete`, {}),
  // Site owner only: delete one browser visitor's records (not an account). { events }.
  deleteVisitor: (key) => api.post(`/admin/stats/visitors/${encodeURIComponent(key)}/delete`, {}),
  journey: (key, days = 30) => api.get(`/admin/stats/visitors/${encodeURIComponent(key)}?days=${days}`),
  // A visitor who is not signed in: the plans saved in their browser, under their random visitor number.
  visitorPlans: (vid, plans, planner) => api.post('/stats/visitor-plans', { vid, plans, planner }),
  eventDetail: (name, days = 30) => api.get(`/admin/stats/events/${encodeURIComponent(name)}?days=${days}`),
}
