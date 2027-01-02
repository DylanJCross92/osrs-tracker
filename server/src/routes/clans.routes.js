import { Router } from 'express'
import { rateLimit } from '../utils/rateLimit.js'
import { attachUser, requireUser } from './auth.routes.js'
import { renderClanInviteCardPng, renderClanWrappedCardPng, renderCompetitionCardPng } from '../services/cardImage.service.js'
import { setRequirements, checkPlayer } from '../services/clanRequirements.service.js'
import { clanReport } from '../services/clanReport.service.js'
import { clanWrappedYear, clanWrappedYears, getClanWrapped, historyFilling } from '../services/clanWrapped.service.js'
import { ClanError, addMemberDirect, approveRequest, setAcceptingRequests, updateClanDetails, canManage, createClan, declineRequest, deleteClan, getClanView, getInviteCardData, listPublicClans, clanBySlug, joinClan, joinClanBySlug, myClans, previewInvite, removeMember, resetInvite, roleOf, setModerator } from '../services/clans.service.js'
import { CompetitionError, cancelCompetition, createCompetition, getCompetition, getCompetitionTrace, exploreCompetitions, getCompetitionShareData, pastWinners } from '../services/competitions.service.js'
import { weeklyRaceView } from '../services/weeklyRace.service.js'
import { getClanActivity } from '../services/clanActivity.service.js'
import { assignPlayer, cancelBingo, createBingo, getBingo, listClanBingo, tickTile, untickTile } from '../services/bingo.service.js'
import { importProgress, previewWomGroup, startWomImport } from '../services/clanImport.service.js'
import { connectWebhook, disconnectWebhook, sendTest, updateSettings } from '../services/clanDiscord.service.js'
import { addEvent, calendarFor, deleteEvent, icsFor, setRsvp, skipOccurrence, updateEvent } from '../services/clanCalendar.service.js'
import { pool } from '../db.js'

export const clansRouter = Router()

const createLimiter = rateLimit({ windowMs: 3_600_000, max: 10, message: 'Too many clans created, please try again later.' })
// Joining may add a player and ask the hiscores about them, so it is limited per address.
const joinLimiter = rateLimit({ windowMs: 3_600_000, max: 30, message: 'Too many join attempts, please try again later.' })
const checkLimiter = rateLimit({ windowMs: 3_600_000, max: 200, message: 'Too many checks, please try again later.' })
const rsvpLimiter = rateLimit({ windowMs: 3_600_000, max: 300, message: 'Too many answers, please try again later.' })
const manageLimiter = rateLimit({ windowMs: 3_600_000, max: 120, message: 'Too many changes, please try again later.' })

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof ClanError || err instanceof CompetitionError) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

// The clan named in the address, and what this account may do in it.
async function clanAs(req, res, { manage = false, owner = false } = {}) {
  const clan = await clanBySlug(req.params.slug)
  if (!clan) {
    res.status(404).json({ error: 'That clan does not exist.' })
    return null
  }
  const role = await roleOf(clan, req.user?.id)
  const ok = owner ? role === 'owner' : manage ? canManage(role) : true
  if (!ok) {
    res.status(403).json({ error: owner ? 'Only the clan owner can do that.' : 'Only the clan owner or a moderator can do that.' })
    return null
  }
  return clan
}

clansRouter.post('/clans', attachUser, requireUser, createLimiter, handle(async (req, res) => res.status(201).json(await createClan(req.user, req.body))))

// The Clans page: every clan, with its competitions. Public.
clansRouter.get('/clans', handle(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60')
  res.json(await listPublicClans())
}))

clansRouter.get('/clans/mine', attachUser, requireUser, handle(async (req, res) => {
  res.set('Cache-Control', 'no-store')
  res.json({ clans: await myClans(req.user) })
}))

// What an invite link shows before joining.
clansRouter.get('/clans/invite/:token', handle(async (req, res) => {
  const preview = await previewInvite(req.params.token)
  if (!preview) return res.status(404).json({ error: 'That invite link is not valid any more.' })
  res.set('Cache-Control', 'no-store')
  res.json(preview)
}))

// The picture for an invite link: the clan, who is in it and what is on. Drawn from live numbers; the link is its own key.
const imageLimiter = rateLimit({ windowMs: 3_600_000, max: 120, message: 'Too many requests.' })
clansRouter.get('/clans/invite/:token/image.png', imageLimiter, async (req, res, next) => {
  try {
    const data = await getInviteCardData(req.params.token)
    if (!data) return res.status(404).end()
    const png = await renderClanInviteCardPng(data)
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=300' })
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// Importing a Wise Old Man group as a clan: a preview of what would come over, then the import itself (the members are added in the background).
const importLimiter = rateLimit({ windowMs: 3_600_000, max: 20, message: 'Too many imports, please try again later.' })
clansRouter.post('/clans/import/wom/preview', attachUser, requireUser, importLimiter, handle(async (req, res) => {
  res.json(await previewWomGroup(req.body?.group, req.user))
}))
clansRouter.post('/clans/import/wom', attachUser, requireUser, importLimiter, handle(async (req, res) => {
  res.status(201).json(await startWomImport(req.user, req.body?.group))
}))
clansRouter.get('/clans/:slug/import', attachUser, requireUser, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json({ import: await importProgress(clan.id) })
}))

// A clan's Discord channel. Owner only; the webhook is accepted here and never sent back (the clan page only learns that it is connected).
const discordLimiter = rateLimit({ windowMs: 3_600_000, max: 30, message: 'Too many changes, please try again later.' })
clansRouter.post('/clans/:slug/discord', attachUser, requireUser, discordLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json(await connectWebhook(clan, req.body?.url))
}))
clansRouter.post('/clans/:slug/discord/settings', attachUser, requireUser, discordLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json({ settings: await updateSettings(clan, req.body) })
}))
clansRouter.post('/clans/:slug/discord/test', attachUser, requireUser, discordLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json(await sendTest(clan))
}))
clansRouter.post('/clans/:slug/discord/disconnect', attachUser, requireUser, discordLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json(await disconnectWebhook(clan))
}))

clansRouter.post('/clans/join', attachUser, joinLimiter, handle(async (req, res) => res.json(await joinClan({ token: req.body?.token, rsn: req.body?.rsn, user: req.user }))))

// Asking to join from a clan's own page, with no invite link (the owner still approves, unless the clan lets everyone in).
clansRouter.post('/clans/:slug/request', attachUser, joinLimiter, handle(async (req, res) => res.json(await joinClanBySlug({ slug: req.params.slug, rsn: req.body?.rsn, user: req.user }))))

// The site's own weekly race: this week's leaders, time left and last week's winner. Public. { clan, current, top, last } or null.
clansRouter.get('/clans/weekly', handle(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=30')
  res.json({ weekly: await weeklyRaceView() })
}))

clansRouter.get('/clans/:slug', attachUser, handle(async (req, res) => {
  const view = await getClanView(req.params.slug, req.user)
  if (!view) return res.status(404).json({ error: 'That clan does not exist.' })
  res.set('Cache-Control', 'no-store')
  res.json(view)
}))

// Public, like the clan page: what happened lately and the clan's records.
clansRouter.get('/clans/:slug/activity', handle(async (req, res) => {
  const clan = await clanBySlug(req.params.slug)
  if (!clan) return res.status(404).json({ error: 'That clan does not exist.' })
  res.set('Cache-Control', 'public, max-age=60')
  res.json(await getClanActivity(clan))
}))

clansRouter.post('/clans/:slug/invite/reset', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json({ inviteToken: await resetInvite(clan) })
}))

clansRouter.post('/clans/:slug/details', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json({ clan: await updateClanDetails(clan, req.body) })
}))

// What the clan asks of people who want to join: the owner sets it, and anyone can see how a player measures up to it before asking.
clansRouter.post('/clans/:slug/requirements', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  res.json({ requirements: await setRequirements(clan, req.body, ClanError) })
}))

clansRouter.get('/clans/:slug/requirements/check/:username', checkLimiter, handle(async (req, res) => {
  const clan = await clanBySlug(req.params.slug)
  if (!clan) return res.status(404).json({ error: 'That clan does not exist.' })
  res.json(await checkPlayer(clan, req.params.username))
}))

// The member report (who has gone quiet, who is new, who has been around a while) for the owner and moderators.
clansRouter.get('/clans/:slug/report', attachUser, requireUser, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await clanReport(clan))
}))

// A clan's year in review. Public, like the clan page; the picture is what a shared link unfurls into.
clansRouter.get('/clans/:slug/wrapped', handle(async (req, res) => {
  const clan = await clanBySlug(req.params.slug)
  if (!clan) return res.status(404).json({ error: 'That clan does not exist.' })
  const year = clanWrappedYear(req.query.year)
  const [wrapped, filling, years] = await Promise.all([getClanWrapped(clan, year), historyFilling(clan.id), clanWrappedYears(clan, year)])
  // `filling` is what an import from Wise Old Man is still bringing in; the page says the year is not complete until it is done.
  res.json({ year, years, wrapped, filling })
}))

clansRouter.get('/clans/:slug/wrapped/image.png', imageLimiter, async (req, res, next) => {
  try {
    const clan = await clanBySlug(req.params.slug)
    const year = clanWrappedYear(req.query.year)
    const wrapped = clan ? await getClanWrapped(clan, year) : null
    if (!wrapped) return res.status(404).end()
    const png = await renderClanWrappedCardPng(wrapped)
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=600' })
    res.send(png)
  } catch (err) {
    next(err)
  }
})

clansRouter.post('/clans/:slug/requests/accepting', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  if (typeof req.body?.accepting !== 'boolean') return res.status(400).json({ error: 'Choose on or off.' })
  res.json({ acceptingRequests: await setAcceptingRequests(clan, req.body.accepting) })
}))

clansRouter.post('/clans/:slug/requests/:username/approve', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  await approveRequest(clan, req.params.username, req.user.id)
  res.json({ ok: true })
}))

clansRouter.post('/clans/:slug/requests/:username/decline', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  await declineRequest(clan, req.params.username)
  res.json({ ok: true })
}))

clansRouter.post('/clans/:slug/delete', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  // The word has to come with the request, as it has to be typed on the page.
  if (String(req.body?.confirm || '').trim().toLowerCase() !== 'delete') return res.status(400).json({ error: 'Type Delete to confirm deleting the clan.' })
  await deleteClan(clan)
  res.json({ ok: true })
}))

// The owner or a moderator adds a player straight away (the player is added to the site first when it is new).
clansRouter.post('/clans/:slug/members', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await addMemberDirect(clan, req.user, req.body?.rsn))
}))

clansRouter.post('/clans/:slug/members/:username/remove', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res)
  if (!clan) return
  await removeMember(req.user, clan, req.params.username)
  res.json({ ok: true })
}))

clansRouter.post('/clans/:slug/members/:username/mod', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { owner: true })
  if (!clan) return
  await setModerator(clan, req.params.username, Boolean(req.body?.mod))
  res.json({ ok: true })
}))

clansRouter.post('/clans/:slug/competitions', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.status(201).json(await createCompetition(clan, req.user, req.body))
}))

// The clan calendar. Reading it (and subscribing to it) is public, like competitions; adding, changing and removing events is for the owner and moderators.
// ?from and ?to are ISO times; the answer holds the clan's events (repeating ones written out for that window) and its competitions and bingos.
clansRouter.get('/clans/:slug/calendar', attachUser, handle(async (req, res) => {
  const clan = await clanAs(req, res)
  if (!clan) return
  const role = await roleOf(clan, req.user?.id)
  res.set('Cache-Control', 'no-store')
  res.json({ ...(await calendarFor(clan, Date.parse(String(req.query.from)), Date.parse(String(req.query.to)), { userId: req.user?.id, member: Boolean(role) })), viewer: { role, canManage: canManage(role) } })
}))

clansRouter.get('/clans/:slug/calendar.ics', async (req, res, next) => {
  try {
    const clan = await clanBySlug(req.params.slug)
    if (!clan) return res.status(404).json({ error: 'That clan does not exist.' })
    res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'Content-Disposition': `inline; filename="${clan.slug.replace(/[^a-z0-9-]/gi, '')}.ics"` })
    res.send(await icsFor(clan))
  } catch (err) {
    next(err)
  }
})

clansRouter.post('/clans/:slug/calendar', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.status(201).json(await addEvent(clan, req.user, req.body))
}))

clansRouter.post('/clans/:slug/calendar/:id', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await updateEvent(clan, req.params.id, req.body))
}))

// Members say whether they are coming to one day of an event: { at: the day's start, answer: 'going' | 'maybe' | 'none' }.
clansRouter.post('/clans/:slug/calendar/:id/rsvp', attachUser, requireUser, rsvpLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res)
  if (!clan) return
  res.json(await setRsvp(clan, req.user, await roleOf(clan, req.user.id), req.params.id, req.body?.at, req.body?.answer))
}))

clansRouter.post('/clans/:slug/calendar/:id/skip', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await skipOccurrence(clan, req.params.id, req.body?.at))
}))

clansRouter.post('/clans/:slug/calendar/:id/delete', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await deleteEvent(clan, req.params.id))
}))

// Bingo. Reading is public, like competitions; setting one up and ticking its manual tiles is for the owner and moderators.
clansRouter.get('/clans/:slug/bingo', handle(async (req, res) => {
  const clan = await clanBySlug(req.params.slug)
  if (!clan) return res.status(404).json({ error: 'That clan does not exist.' })
  res.set('Cache-Control', 'no-store')
  res.json({ events: await listClanBingo(clan.id) })
}))

clansRouter.get('/clans/:slug/bingo/:id', attachUser, handle(async (req, res) => {
  const clan = await clanBySlug(req.params.slug)
  const id = Number(req.params.id)
  const found = clan && Number.isInteger(id) ? await getBingo(id) : null
  if (!found || found.event.clanId !== clan.id) return res.status(404).json({ error: 'That bingo does not exist.' })
  const role = await roleOf(clan, req.user?.id)
  res.set('Cache-Control', 'no-store')
  res.json({ ...found, viewer: { role, canManage: canManage(role) } })
}))

clansRouter.post('/clans/:slug/bingo', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.status(201).json(await createBingo(clan, req.user, req.body))
}))

clansRouter.post('/clans/:slug/bingo/:id/tiles/:tileId/tick', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await tickTile(clan, req.user, Number(req.params.id), Number(req.params.tileId), Number(req.body?.teamId), req.body?.proof))
}))

clansRouter.post('/clans/:slug/bingo/:id/tiles/:tileId/untick', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await untickTile(clan, Number(req.params.id), Number(req.params.tileId), Number(req.body?.teamId)))
}))

clansRouter.post('/clans/:slug/bingo/:id/players', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  const teamId = req.body?.teamId == null ? null : Number(req.body.teamId)
  res.json(await assignPlayer(clan, Number(req.params.id), String(req.body?.username || ''), teamId))
}))

clansRouter.post('/clans/:slug/bingo/:id/cancel', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const clan = await clanAs(req, res, { manage: true })
  if (!clan) return
  res.json(await cancelBingo(clan, Number(req.params.id)))
}))

// The Explore list on the Clans page: competitions running, starting soon and recently finished, across the public clans. Public.
clansRouter.get('/competitions/explore', handle(async (req, res) => {
  res.set('Cache-Control', 'public, max-age=60')
  res.json(await exploreCompetitions())
}))

// How each entrant's gain grew over the competition, for the race trace on its page. Public, like the page.
clansRouter.get('/competitions/:id/trace', handle(async (req, res) => {
  const id = Number(req.params.id)
  const trace = Number.isInteger(id) ? await getCompetitionTrace(id) : null
  if (!trace) return res.status(404).json({ error: 'That competition does not exist.' })
  res.set('Cache-Control', 'public, max-age=60')
  res.json(trace)
}))

clansRouter.get('/competitions/:id', attachUser, handle(async (req, res) => {
  const id = Number(req.params.id)
  const found = Number.isInteger(id) ? await getCompetition(id) : null
  if (!found) return res.status(404).json({ error: 'That competition does not exist.' })
  const clan = await clanBySlug(found.competition.clan.slug)
  const role = clan ? await roleOf(clan, req.user?.id) : null
  res.set('Cache-Control', 'no-store')
  // `history`: the clan's finished competitions before this one, with who won. `viewer.inviteToken` is the clan's invite link, for its members to pass on.
  res.json({ ...found, history: clan ? await pastWinners(clan.id, id) : [], viewer: { role, canManage: canManage(role), canInvite: Boolean(role), inviteToken: role && clan ? clan.invite_token : null } })
}))

// The picture for a shared competition: its title, where it stands and the top five. Public, like the page. Drawn from live numbers.
clansRouter.get('/competitions/:id/image.png', imageLimiter, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const data = Number.isInteger(id) ? await getCompetitionShareData(id) : null
    if (!data) return res.status(404).end()
    const png = await renderCompetitionCardPng(data)
    res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=120' })
    res.send(png)
  } catch (err) {
    next(err)
  }
})

clansRouter.post('/competitions/:id/cancel', attachUser, requireUser, manageLimiter, handle(async (req, res) => {
  const id = Number(req.params.id)
  const { rows } = Number.isInteger(id) ? await pool.query('SELECT g.* FROM competitions c JOIN clans g ON g.id = c.clan_id WHERE c.id = $1', [id]) : { rows: [] }
  if (!rows[0]) return res.status(404).json({ error: 'That competition does not exist.' })
  if (!canManage(await roleOf(rows[0], req.user.id))) return res.status(403).json({ error: 'Only the clan owner or a moderator can do that.' })
  await cancelCompetition(id)
  res.json({ ok: true })
}))
