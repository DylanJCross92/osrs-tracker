import { Router } from 'express'
import { PlayerNotFoundError, SKILL_NAMES } from '../services/osrsHiscores.service.js'
import { buildJourney } from '../utils/journey.js'
import {
  listPlayers,
  getPlayerListBody,
  getPlayerRow,
  getImportStatuses,
  getNamedPlayers,
  getPlayersNamed,
  getTopWeekGainers,
  updatePlayerInList,
  addPlayer,
  getPlayer,
  getSnapshots,
  getSkillHistory,
  refreshPlayer,
  startWomImport,
  ensureHardcoreRow,
} from '../services/players.service.js'
import { getHardcoreCharacter } from '../services/hardcore.service.js'
import { getActivityHistory, getActivityStats } from '../services/activityStats.service.js'
import { syncAllPlayers } from '../jobs/sync.js'
import { getProfileAchievements, getCelebrations, addCheer, markCelebrationSeen, cheerIds } from '../services/milestones.service.js'
import { searchPlayers, invalidateDiscoverCache, cheerChampion, CHAMPION_CHEER } from '../services/discover.service.js'
import { checkAccountTypeSoon } from '../services/accountType.service.js'
import { invalidateHomeCache } from '../services/home.service.js'
import { invalidateCampfires } from '../services/campfires.service.js'
import { getFollowCounts, getFollowList } from '../services/follows.service.js'
import { getStreak } from '../services/records.service.js'
import { getCompetitionRecord } from '../services/competitions.service.js'
import { rateLimit } from '../utils/rateLimit.js'
import { attachUser } from './auth.routes.js'

const importLimiter = rateLimit({ windowMs: 60_000, max: 6, message: 'Too many player lookups, try again in a minute.' })
const searchLimiter = rateLimit({ windowMs: 10_000, max: 20 })

export const playersRouter = Router()

function handleKnownErrors(err, res, next) {
  if (err instanceof PlayerNotFoundError) return res.status(404).json({ error: err.message })
  if (err.status) return res.status(err.status).json({ error: err.message })
  next(err)
}

// The kept list goes out as it is (already JSON); a browser that has the same copy is answered with "not modified".
async function sendList(res, mode = 'main', status = 200) {
  const { json, etag } = await getPlayerListBody(mode)
  res.status(status).set('ETag', etag).type('application/json').send(json)
}

// The answer to adding or changing a player: just that player ({ player }) when asked with ?one=1, as the site does. Without it the whole
// list, which is what pages opened before this change still expect.
async function sendChanged(req, res, id, status = 200) {
  if (!req.query.one) {
    await updatePlayerInList(id)
    return sendList(res, 'main', status)
  }
  res.status(status).json({ player: await getPlayerRow(id) })
}

playersRouter.get('/', async (req, res, next) => {
  try {
    await sendList(res)
  } catch (err) {
    next(err)
  }
})

// Hardcore Worlds characters that are tracked (the normal list above never has them), same shape as the normal list.
playersRouter.get('/hardcore', async (req, res, next) => {
  try {
    await sendList(res, 'hardcore')
  } catch (err) {
    next(err)
  }
})

// One name (?name=Zezima) with its characters, { player, hardcore }, shaped like rows of the list: what a profile or the dashboard needs.
playersRouter.get('/named', async (req, res, next) => {
  try {
    const name = String(req.query.name || '').trim()
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) return res.json({ player: null, hardcore: null })
    res.json(await getNamedPlayers(name))
  } catch (err) {
    next(err)
  }
})

// Up to 20 names at once (?names=a,b), { players }: their rows of the list, for recent searches and saved plans.
const someLimiter = rateLimit({ windowMs: 60_000, max: 90 })
playersRouter.get('/some', someLimiter, async (req, res, next) => {
  try {
    const names = String(req.query.names || '')
      .split(',')
      .map((n) => n.trim())
      .filter((n) => /^[A-Za-z0-9 _-]{1,12}$/.test(n))
      .slice(0, 20)
    res.json(await getPlayersNamed(names))
  } catch (err) {
    next(err)
  }
})

// The week's biggest gainers, { players }: suggestions for an empty Compare box.
playersRouter.get('/top-week', async (req, res, next) => {
  try {
    const players = await getTopWeekGainers()
    res.set('Cache-Control', 'public, max-age=300')
    res.json({ players })
  } catch (err) {
    next(err)
  }
})

// Where the history import of up to 50 players stands (?ids=1,2): what a page waiting on an import asks every few seconds.
const importStatusLimiter = rateLimit({ windowMs: 60_000, max: 120 })
playersRouter.get('/import-status', importStatusLimiter, async (req, res, next) => {
  try {
    const ids = String(req.query.ids || '')
      .split(',')
      .filter((v) => /^[1-9]\d{0,8}$/.test(v))
      .slice(0, 50)
      .map(Number)
    res.set('Cache-Control', 'no-store')
    res.json(await getImportStatuses(ids))
  } catch (err) {
    next(err)
  }
})

// A name's Hardcore Worlds character: { character: { id, status, life, resets, rank, events } } or { character: null } when it has none. Asking
// also looks for one on the hiscores (at most once a day per name), waiting a few seconds for the answer so a first visit can already show it.
playersRouter.get('/:id/hardcore', async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    let character = await getHardcoreCharacter(player.username)
    if (!character && player.mode === 'main') {
      const lookup = ensureHardcoreRow(player.id).catch((err) => console.error(`[hardcore] lookup failed for "${player.username}":`, err.message))
      await Promise.race([lookup, new Promise((resolve) => setTimeout(resolve, 4000))])
      character = await getHardcoreCharacter(player.username)
    }
    res.set('Cache-Control', 'no-store')
    res.json({ character })
  } catch (err) {
    next(err)
  }
})

// Returns as soon as the player's live snapshot is saved, any Wise Old Man
// history backfill keeps running in the background (see players.service.js)
// and is reflected in each player's womImportStatus from here on, so the
// client can show "still importing" without this request blocking on it.
playersRouter.get('/search', searchLimiter, async (req, res, next) => {
  try {
    res.json(await searchPlayers(req.query.q, { both: req.query.both === '1', short: req.query.short === '1' }))
  } catch (err) {
    next(err)
  }
})

playersRouter.get('/:id/profile', attachUser, async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    const [profile, celebrations, streak, competitions] = await Promise.all([
      getProfileAchievements(player.id),
      getCelebrations(player.id, cheerIds(req), req.user?.id ?? null),
      getStreak(player),
      // Never lets the competition record break the profile: it is left out if it cannot be worked out.
      getCompetitionRecord(player.id).catch((err) => {
        console.error('[profile] could not work out the competition record:', err.message)
        return null
      }),
    ])
    res.json({ ...profile, celebrations, streak, competitions })
  } catch (err) {
    next(err)
  }
})

// How many accounts follow this profile and how many players its owner follows (public, counts only).
playersRouter.get('/:id/follow-counts', async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.set('Cache-Control', 'no-store')
    res.json(await getFollowCounts(player.id))
  } catch (err) {
    next(err)
  }
})

// Who is behind those two counts (public). Followers show as the player they have claimed; accounts are never named any other way.
const followListLimiter = rateLimit({ windowMs: 60_000, max: 60, message: 'Too many requests.' })
playersRouter.get('/:id/follows/:kind', followListLimiter, async (req, res, next) => {
  try {
    const { kind } = req.params
    if (kind !== 'followers' && kind !== 'following') return res.status(404).json({ error: 'Not found.' })
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.set('Cache-Control', 'no-store')
    res.json(await getFollowList(player.id, kind))
  } catch (err) {
    next(err)
  }
})

// A signed-in account has watched the celebration for a recent milestone: remembered against the account, so it never plays for them again.
const seenLimiter = rateLimit({ windowMs: 60_000, max: 30, message: 'Too many requests.' })
playersRouter.post('/:id/celebration-seen', seenLimiter, attachUser, async (req, res, next) => {
  try {
    if (!req.user) return res.status(204).end()
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    const { type, skill, value } = req.body || {}
    await markCelebrationSeen(req.user.id, player.id, { type, skill: typeof skill === 'string' ? skill : '', value: Number(value) })
    res.status(204).end()
  } catch (err) {
    next(err)
  }
})

// Congratulate a player on a fresh big milestone. One per visitor per milestone; anyone can, and if the profile has an owner they are told (by name when you are signed in with a profile of your own).
const cheerLimiter = rateLimit({ windowMs: 3_600_000, max: 40, message: 'That is a lot of congratulations, try again later.' })
playersRouter.post('/:id/cheer', cheerLimiter, attachUser, async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    const { type, skill, value } = req.body || {}
    // One of today's top three on Discover: nothing to name but who.
    if (type === CHAMPION_CHEER) {
      const cheers = await cheerChampion(player.id, cheerIds(req), req.user)
      if (cheers == null) return res.status(404).json({ error: 'They are not in today’s top three any more.' })
      return res.json({ cheers, cheered: true })
    }
    if (!['skill_level', 'skill_xp', 'total_level', 'total_xp'].includes(type) || !Number.isFinite(Number(value))) return res.status(400).json({ error: 'Invalid milestone.' })
    const cheers = await addCheer(player.id, { type, skill: typeof skill === 'string' ? skill : '', value: Number(value) }, cheerIds(req), req.user)
    if (cheers == null) return res.status(404).json({ error: 'That milestone is no longer being celebrated.' })
    res.json({ cheers, cheered: true })
  } catch (err) {
    next(err)
  }
})

playersRouter.post('/', importLimiter, async (req, res, next) => {
  try {
    const { playerId } = await addPlayer(req.body.username)
    await sendChanged(req, res, playerId, 201)
    checkAccountTypeSoon(playerId)
  } catch (err) {
    handleKnownErrors(err, res, next)
  }
})

// Boss kill counts, clue scrolls and minigame scores, with what each gained today, this week and this month.
playersRouter.get('/:id/activities', async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.set('Cache-Control', 'no-store')
    res.json(await getActivityStats(player.id))
  } catch (err) {
    next(err)
  }
})

// One boss's kill count over time (?name=General Graardor), for the pace on an item goal's page.
playersRouter.get('/:id/activities/history', async (req, res, next) => {
  try {
    const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 60) : ''
    if (!name) return res.status(400).json({ error: 'Which activity?' })
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.set('Cache-Control', 'no-store')
    res.json(await getActivityHistory(player.id, name))
  } catch (err) {
    next(err)
  }
})

// One skill's climb to 99 (Discover's "journey to 99").
playersRouter.get('/:id/journey', async (req, res, next) => {
  try {
    const skill = String(req.query.skill || '')
    if (!SKILL_NAMES.includes(skill)) return res.status(400).json({ error: 'Unknown skill.' })
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.set('Cache-Control', 'public, max-age=300')
    res.json(buildJourney(await getSkillHistory(player.id, skill)))
  } catch (err) {
    next(err)
  }
})

playersRouter.get('/:id/snapshots', async (req, res, next) => {
  try {
    const player = await getPlayer(req.params.id)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.json(await getSnapshots(req.params.id))
  } catch (err) {
    next(err)
  }
})

// One-time manual trigger for a player who was never auto-checked (e.g.
// added before this feature existed), runs in the background same as the
// automatic check, see players.service.js.
playersRouter.post('/:id/check-wom-history', importLimiter, async (req, res, next) => {
  try {
    await startWomImport(req.params.id)
    await sendChanged(req, res, Number(req.params.id))
  } catch (err) {
    handleKnownErrors(err, res, next)
  }
})

// Manual sync, so you can see a fresh data point without waiting for the
// scheduler's next hourly run.
playersRouter.post('/:id/refresh', rateLimit({ windowMs: 60_000, max: 20 }), async (req, res, next) => {
  try {
    const result = await refreshPlayer(req.params.id)
    // New stats are in the live feed and on the home page straight away, not after the next scheduled sync.
    if (result?.saved) {
      invalidateDiscoverCache({ insights: false })
      invalidateHomeCache()
      invalidateCampfires()
    }
    await sendChanged(req, res, Number(req.params.id))
  } catch (err) {
    handleKnownErrors(err, res, next)
  }
})

// Checks every tracked player for updates, used to sync on page load
// instead of waiting for the scheduler. Reuses the same staggered,
// error-tolerant, tiered sweep as the hourly job (and skips if one is already running).
playersRouter.post('/sync-all', async (req, res, next) => {
  try {
    await syncAllPlayers()
    res.json(await listPlayers())
  } catch (err) {
    next(err)
  }
})
