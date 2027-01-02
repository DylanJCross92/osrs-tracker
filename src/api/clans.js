import { BASE_URL, api } from './client'

const enc = encodeURIComponent

export const clansApi = {
  // Signed in. { slug, name, description, createdAt, memberCount }. Every clan is listed on the Clans page.
  // clanChat (up to 12 characters) and homeworld (a world number) are optional.
  create: (name, description, clanChat = '', homeworld = '') => api.post('/clans', { name, description, clanChat, homeworld }),
  // Owner only: change the name, description, clan chat and homeworld. { clan }.
  updateDetails: (slug, details) => api.post(`/clans/${enc(slug)}/details`, details),
  // Signed in. What importing a Wise Old Man group would bring (nothing is made yet), from a group link or number:
  // { groupId, name, description, clanChat, homeworld, memberCount, moderators, skipped }.
  importPreview: (group) => api.post('/clans/import/wom/preview', { group }),
  // Signed in. Makes the clan from the group (the caller is its owner) and starts adding the members in the background: { slug, name, memberCount }.
  importStart: (group) => api.post('/clans/import/wom', { group }),
  // Owner or moderator. How the import into this clan is going, or { import: null }:
  // { import: { status: 'running' | 'done' | 'failed', total, added, remaining, skipped: [{ name, reason }], skippedCount, historyFilling, startedAt, finishedAt } }.
  importProgress: (slug) => api.get(`/clans/${enc(slug)}/import`),
  // Owner only. Connects a Discord channel webhook (the address is sent once and never comes back): { connected, webhookName }.
  discordConnect: (slug, url) => api.post(`/clans/${enc(slug)}/discord`, { url }),
  // Owner only. What is posted: { competitions, milestones, weekly, calendar } (booleans) -> { settings }.
  discordSettings: (slug, settings) => api.post(`/clans/${enc(slug)}/discord/settings`, settings),
  discordTest: (slug) => api.post(`/clans/${enc(slug)}/discord/test`, {}),
  discordDisconnect: (slug) => api.post(`/clans/${enc(slug)}/discord/disconnect`, {}),
  // Public. The Clans page: { clans: [{ slug, name, description, createdAt, memberCount, weekGain, topMembers, competitions }],
  // running: [{ ...competition, clan: { slug, name } }], totals: { clans, members, runningCompetitions, weekGain } }
  // `fresh` skips the short cache, for the moment right after someone joins.
  list: (fresh = false) => api.get(fresh ? `/clans?t=${Date.now()}` : '/clans'),
  // Signed in. { clans: [{ ...clan, openCompetitions, owner }] }
  mine: () => api.get('/clans/mine'),
  // Anyone. The clan, its members with this week's gain, its competitions and what the viewer may do:
  // `requests` (owner and moderators only): the people waiting to be let in, [{ username, displayName, requestedAt, overallLevel, signedIn }].
  // { clan, members, requests, competitions, viewer: { role, canManage, canInvite, inviteToken } }
  get: (slug) => api.get(`/clans/${enc(slug)}`),
  // Anyone. What happened in the clan lately and its records: { feed: [{ kind: 'milestone' | 'competition_started' | 'competition_finished', at, ... }],
  // records: [{ key, title, unit, value, holder: { username, displayName } | undefined, competition, start, end }] }.
  activity: (slug) => api.get(`/clans/${enc(slug)}/activity`),
  // The clan calendar. Anyone: what is on between two ISO times (two months at most):
  // { events: [{ id, title, kind, description, location, startsAt, endsAt, tz, repeatEvery, repeatUntil, remindMinutes, repeats, firstStartsAt }] (repeating ones written out),
  //   races: [{ kind: 'competition' | 'bingo', id, title, status, startsAt, endsAt, url }], viewer: { role, canManage } }.
  calendar: (slug, from, to) => api.get(`/clans/${enc(slug)}/calendar?from=${enc(from)}&to=${enc(to)}`),
  // Owner or moderator. An event is { title, kind, description, location, startsAt, endsAt, repeatEvery (weeks, 0 = once), repeatUntil, remindMinutes, tz } -> { event }.
  calendarAdd: (slug, event) => api.post(`/clans/${enc(slug)}/calendar`, event),
  calendarUpdate: (slug, id, event) => api.post(`/clans/${enc(slug)}/calendar/${id}`, event),
  // Takes the one occurrence that starts at `at` (ISO) off a repeating event.
  calendarSkip: (slug, id, at) => api.post(`/clans/${enc(slug)}/calendar/${id}/skip`, { at }),
  // A member says whether they are coming to the day of an event that starts at `at` (ISO): answer is 'going', 'maybe' or 'none'. Gives that day's counts back.
  calendarRsvp: (slug, id, at, answer) => api.post(`/clans/${enc(slug)}/calendar/${id}/rsvp`, { at, answer }),
  calendarDelete: (slug, id) => api.post(`/clans/${enc(slug)}/calendar/${id}/delete`, {}),
  // The address Google, Apple and Outlook calendars subscribe to.
  calendarFeed: (slug) => new URL(`${BASE_URL}/clans/${enc(slug)}/calendar.ics`, window.location.origin).href,
  // Bingo. Public: { events: [{ id, title, mode, size, status, startsAt, endsAt, teams, tilesTotal, leader: { name, tiles, blackout } | null }] }.
  bingoList: (slug) => api.get(`/clans/${enc(slug)}/bingo`),
  // Public: { event, tiles: [{ id, position, kind, name, target, note }], teams: [{ id, name, colour, members, progress: { [tileId]: { progress, goal, done, doneAt, source, proof } },
  // tiles, lines, blackout, rank }], winner, viewer: { role, canManage } }.
  bingo: (slug, id) => api.get(`/clans/${enc(slug)}/bingo/${id}`),
  // Owner and moderators: set one up, tick or untick a manual tile for a team, move a player between teams (teamId null takes them off), cancel.
  createBingo: (slug, body) => api.post(`/clans/${enc(slug)}/bingo`, body),
  bingoTick: (slug, id, tileId, teamId, proof = '') => api.post(`/clans/${enc(slug)}/bingo/${id}/tiles/${tileId}/tick`, { teamId, proof }),
  bingoUntick: (slug, id, tileId, teamId) => api.post(`/clans/${enc(slug)}/bingo/${id}/tiles/${tileId}/untick`, { teamId }),
  bingoPlayer: (slug, id, username, teamId) => api.post(`/clans/${enc(slug)}/bingo/${id}/players`, { username, teamId }),
  bingoCancel: (slug, id) => api.post(`/clans/${enc(slug)}/bingo/${id}/cancel`, {}),
  // What an invite link shows before joining: { slug, name, description, memberCount, acceptingRequests }.
  preview: (token) => api.get(`/clans/invite/${enc(token)}`),
  // Ask to join with an RSN. The owner or a moderator answers, so for most people the result is
  // { slug, name, player, status: 'pending', alreadyRequested, alreadyMember: false, verified }. An owner or moderator is added
  // straight away ({ status: 'member' }), and someone already in gets { status: 'member', alreadyMember: true }.
  join: (token, rsn) => api.post('/clans/join', { token, rsn }),
  // The same from the clan's own page or the Clans page, with no invite link. A clan that lets everyone in (the weekly race) answers
  // { status: 'member' } at once; otherwise { status: 'pending' } until the owner or a moderator approves.
  request: (slug, rsn) => api.post(`/clans/${enc(slug)}/request`, { rsn }),
  // Public. The site's own weekly race: { weekly: { clan: { slug, name, description, memberCount }, current: { id, title, status, startsAt, endsAt, entrants }
  // | null, members: ['lower case names'], top: [{ rank, username, displayName, gain }], last: { id, title, winners: [{ username, displayName, gain }] } | null } | null }.
  weekly: (fresh = false) => api.get(fresh ? `/clans/weekly?t=${Date.now()}` : '/clans/weekly'),
  // Owner only: turn new join requests on or off for the invite link. Requests already waiting can still be answered.
  setAcceptingRequests: (slug, accepting) => api.post(`/clans/${enc(slug)}/requests/accepting`, { accepting }),
  // Owner or moderator: let a waiting player in, or turn the request down.
  approveRequest: (slug, username) => api.post(`/clans/${enc(slug)}/requests/${enc(username)}/approve`),
  declineRequest: (slug, username) => api.post(`/clans/${enc(slug)}/requests/${enc(username)}/decline`),
  // Owner only: what the clan asks of people who want to join. { items: [{ kind: 'total_level' | 'combat_level' | 'skill_level' | 'activity', name?, target }], enforce }.
  setRequirements: (slug, body) => api.post(`/clans/${enc(slug)}/requirements`, body),
  // Public: the clan's requirements and how this player measures up. { requirements, checks: [{ kind, name?, target, text, have, met }] | null }.
  requirementCheck: (slug, rsn) => api.get(`/clans/${enc(slug)}/requirements/check/${enc(rsn)}`),
  // Owner or moderator: { members: [{ username, displayName, role, isOwner, rankTitle, joinedAt, daysInClan, overallLevel, ehp, lastGainAt, quietDays, quietAtLeast }], summary, windowDays }.
  report: (slug) => api.get(`/clans/${enc(slug)}/report`),
  // Public: { year, wrapped } where wrapped is the clan's year in numbers, or null when there is not a year to show yet.
  wrapped: (slug, year) => api.get(`/clans/${enc(slug)}/wrapped${year ? `?year=${year}` : ''}`),
  wrappedImageUrl: (slug, year) => `${BASE_URL}/clans/${enc(slug)}/wrapped/image.png${year ? `?year=${year}` : ''}`,
  wrappedPageUrl: (slug, year) => `${window.location.origin}/clans/${enc(slug)}/wrapped${year ? `?year=${year}` : ''}`,
  resetInvite: (slug) => api.post(`/clans/${enc(slug)}/invite/reset`),
  // Owner or moderator: add a player straight away, by name. A player the site does not track yet is added first.
  // { player: { username, displayName }, alreadyMember }
  addMember: (slug, rsn) => api.post(`/clans/${enc(slug)}/members`, { rsn }),
  remove: (slug, username) => api.post(`/clans/${enc(slug)}/members/${enc(username)}/remove`),
  setModerator: (slug, username, mod) => api.post(`/clans/${enc(slug)}/members/${enc(username)}/mod`, { mod }),
  // Owner only. `confirm` has to be the word "Delete" (the clan page asks for it to be typed).
  delete: (slug, confirm) => api.post(`/clans/${enc(slug)}/delete`, { confirm }),
  // The picture for an invite link: the clan, who is in it and the competition that is on.
  inviteImageUrl: (token) => `${BASE_URL}/clans/invite/${enc(token)}/image.png`,
  inviteUrl: (token) => `${window.location.origin}/join/${enc(token)}`,
  pageUrl: (slug) => `${window.location.origin}/clans/${enc(slug)}`,
  // Owner or moderator. `body`: { title, metric: 'skill_xp' | 'overall_xp' | 'activity' (with the hiscores name in `activity`), skill, startsAt, endsAt } (dates as ISO strings).
  createCompetition: (slug, body) => api.post(`/clans/${enc(slug)}/competitions`, body),
}

export const competitionsApi = {
  // Public. The Explore list on the Clans page, from every public clan (the weekly race is there too, with `official: true`):
  // { live, upcoming, completed }, each [{ id, title, metric, skill, label, status, startsAt, endsAt, entrants, clan: { slug, name },
  // top: { username, displayName, gain } | null (the leader of a live one, the winner of a finished one), tied }]. At most a dozen of each.
  explore: () => api.get('/competitions/explore'),
  // { competition: { id, title, metric, skill, startsAt, endsAt, status, clan: { slug, name } },
  //   standings: [{ rank, username, displayName, gain, startXp, currentXp/endXp, gapToAbove, pending, joinedLate }],
  //   entrants, viewer: { role, canManage } }
  // `history`: the clan's finished competitions before this one, newest first: [{ id, title, metric, skill, endsAt, entrants, winners: [{ username, displayName, gain }] }].
  // `viewer` also has canInvite and inviteToken (the clan's invite link, for its members), and `competition.clan.openJoin` says anyone may join.
  get: (id) => api.get(`/competitions/${id}`),
  // How each entrant's gain grew, for the race trace: { times: [ISO], series: [{ username, displayName, values: [gain at each time, null before they started] }] }, the top dozen. Public.
  trace: (id) => api.get(`/competitions/${id}/trace`),
  // The picture for a shared competition: its title and the top five. Public.
  imageUrl: (id) => `${BASE_URL}/competitions/${id}/image.png`,
  // The shared link is marked, so visits it brings are counted.
  pageUrl: (id) => `${window.location.origin}/competitions/${id}?from=share`,
  cancel: (id) => api.post(`/competitions/${id}/cancel`),
}
