import { Router } from 'express'
import { attachUser, requireUser } from './auth.routes.js'
import { rateLimit } from '../utils/rateLimit.js'
import { SyncPayloadError, cleanSync, keyFromHeader } from '../utils/runeliteSync.js'
import { renameFromSync } from '../services/runeliteRename.service.js'
import { createKey, deleteCharacter, deleteKey, saveSync, status, userForKey } from '../services/runeliteSync.service.js'
import { ProofError, accountKeyOf, cleanXp, timerFor } from '../utils/runelitePlugin.js'
import { noteLogout, startPluginTimer } from '../services/runelitePlugin.service.js'
import { beginProof, confirmProof, proofStatus } from '../services/runeliteClaim.service.js'
import { getPlayerByUsername } from '../services/players.service.js'
import { getUserRoles } from '../services/runeliteSync.service.js'
import { hasRole } from '../utils/roles.js'

export const runeliteRouter = Router()

const syncLimiter = rateLimit({ windowMs: 60_000, max: 30, message: 'Syncing too often, TickGains will try again shortly.' })
const keyLimiter = rateLimit({ windowMs: 3_600_000, max: 15, message: 'Too many new keys, please try again later.' })

// What the plugin posts. It has no cookie: the account is whoever the sync key belongs to.
runeliteRouter.post('/runelite/sync', syncLimiter, async (req, res, next) => {
  try {
    const userId = await userForKey(keyFromHeader(req.headers.authorization))
    if (!userId) return res.status(401).json({ error: 'That sync key is not valid. Make a new one on tickgains.com under My account.' })
    const sync = cleanSync(req.body)
    await saveSync(userId, sync)
    // A character that changed its name in the game takes its TickGains profile with it, when the account owns that profile.
    const rename = await renameFromSync(userId, sync.accountKey)
    res.json({ ok: true, ...(rename || {}) })
  } catch (err) {
    if (err instanceof SyncPayloadError) return res.status(400).json({ error: err.message })
    next(err)
  }
})

/** Runs a plugin request for whoever the sync key belongs to, turning what can go wrong into a message for the game chat. */
const fromPlugin = (work) => async (req, res, next) => {
  try {
    const userId = await userForKey(keyFromHeader(req.headers.authorization))
    if (!userId) return res.status(401).json({ error: 'That sync key is not valid. Make a new one on tickgains.com under My account.' })
    res.json({ ok: true, ...(await work(userId, req.body)) })
  } catch (err) {
    if (err instanceof SyncPayloadError) return res.status(400).json({ error: err.message })
    if (err instanceof ProofError) return res.status(err.status).json({ error: err.message })
    if (err.status === 503) return res.status(503).json({ error: 'The OSRS hiscores are not answering right now. Try again in a minute.' })
    next(err)
  }
}

// Something happened in game: the player logged out, planted something or filled a bird house.
runeliteRouter.post(
  '/runelite/event',
  syncLimiter,
  fromPlugin(async (userId, body) => {
    const accountKey = accountKeyOf(body)
    if (body.type === 'logout') return { watching: await noteLogout(userId, accountKey) }
    const timer = timerFor(body)
    if (!timer) return { timer: null }
    return { timer: (await startPluginTimer(userId, accountKey, timer)) ? timer.label : null }
  }),
)

// Claiming a profile from inside the game. For admins only until the plugin is public.
const claimLimiter = rateLimit({ windowMs: 600_000, max: 20, message: 'Too many tries, please wait a few minutes.' })
async function onlyAdmins(userId) {
  if (!hasRole(await getUserRoles(userId), 'admin', 'owner')) throw new ProofError('Claiming with RuneLite is not open yet. Claim with a code on tickgains.com for now.', 403)
}
runeliteRouter.post(
  '/runelite/claim',
  claimLimiter,
  fromPlugin(async (userId, body) => {
    await onlyAdmins(userId)
    const accountKey = accountKeyOf(body)
    const name = typeof body.name === 'string' ? body.name.replace(/\u00a0/g, ' ').trim() : ''
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) throw new ProofError('That did not have a valid player name.')
    return beginProof(userId, { accountKey, name, xp: cleanXp(body.xp) })
  }),
)
runeliteRouter.post(
  '/runelite/claim/confirm',
  claimLimiter,
  fromPlugin(async (userId, body) => {
    await onlyAdmins(userId)
    if (!Number.isSafeInteger(body?.id)) throw new ProofError('That claim could not be found.', 404)
    await confirmProof(userId, body.id)
    return {}
  }),
)

// The rest is for the signed-in person on the website.
runeliteRouter.get('/players/:username/claim/runelite', attachUser, requireUser, async (req, res, next) => {
  try {
    const player = await getPlayerByUsername(req.params.username)
    if (!player) return res.status(404).json({ error: 'That player is not being tracked yet.' })
    res.set('Cache-Control', 'no-store')
    res.json(await proofStatus(req.user.id, player.id))
  } catch (err) {
    next(err)
  }
})
runeliteRouter.get('/runelite', attachUser, requireUser, async (req, res, next) => {
  try {
    res.json(await status(req.user.id))
  } catch (err) {
    next(err)
  }
})
runeliteRouter.post('/runelite/key', attachUser, requireUser, keyLimiter, async (req, res, next) => {
  try {
    res.json({ key: await createKey(req.user.id) })
  } catch (err) {
    next(err)
  }
})
runeliteRouter.delete('/runelite/key', attachUser, requireUser, async (req, res, next) => {
  try {
    await deleteKey(req.user.id)
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
runeliteRouter.delete('/runelite/characters/:id', attachUser, requireUser, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isSafeInteger(id) || !(await deleteCharacter(req.user.id, id))) return res.status(404).json({ error: 'That character is not synced to this account.' })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
