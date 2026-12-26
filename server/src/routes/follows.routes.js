import { Router } from 'express'
import { getPlayerByUsername } from '../services/players.service.js'
import { rateLimit } from '../utils/rateLimit.js'
import { attachUser, requireUser } from './auth.routes.js'
import { FollowError, followPlayer, getFollowingFeed, listFollows, setFollows, unfollowPlayer } from '../services/follows.service.js'
import { addActivityCheer, getFollowingActivity } from '../services/followActivity.service.js'
import { cheerIds } from '../services/milestones.service.js'

export const followsRouter = Router()

const writeLimiter = rateLimit({ windowMs: 60_000, max: 60 })
const feedLimiter = rateLimit({ windowMs: 60_000, max: 60 })
const gzLimiter = rateLimit({ windowMs: 3_600_000, max: 60, message: 'That is a lot of congratulations, try again later.' })
const GZ_TYPES = ['skill_level', 'skill_xp', 'total_level', 'total_xp', 'goal', 'boss_day', 'clue_day', 'xp_day', 'best_day']

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof FollowError) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

followsRouter.get(
  '/follows',
  attachUser,
  requireUser,
  handle(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json({ players: await listFollows(req.user.id) })
  }),
)

// Replace the whole list (used when signing in to bring in what the browser had).
followsRouter.put(
  '/follows',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    res.json({ players: await setFollows(req.user.id, req.body?.names) })
  }),
)

for (const [action, fn] of [['follow', followPlayer], ['unfollow', unfollowPlayer]]) {
  followsRouter.post(
    `/players/:username/${action}`,
    attachUser,
    requireUser,
    writeLimiter,
    handle(async (req, res) => {
      const player = await getPlayerByUsername(req.params.username)
      if (!player) return res.status(404).json({ error: 'That player is not being tracked yet.' })
      await fn(req.user.id, player.id)
      res.json({ players: await listFollows(req.user.id) })
    }),
  )
}

// The Following strip. Public: it is built from public player data and a list of names.
followsRouter.get(
  '/following/feed',
  feedLimiter,
  handle(async (req, res) => {
    const names = String(req.query.names || '').split(',')
    res.set('Cache-Control', 'public, max-age=60')
    res.json(await getFollowingFeed(names))
  }),
)

// What happened to them lately. It says whether this person has already celebrated each line, so it is never cached for others.
followsRouter.get(
  '/following/activity',
  feedLimiter,
  attachUser,
  handle(async (req, res) => {
    const names = String(req.query.names || '').split(',')
    res.set('Cache-Control', 'no-store')
    res.json(await getFollowingActivity(names, cheerIds(req)))
  }),
)

// A 🎉 on one line of it. Anyone can, once per line; signed in with a profile of your own, the owner is told it was you.
followsRouter.post(
  '/following/gz',
  gzLimiter,
  attachUser,
  handle(async (req, res) => {
    const { username, type, skill, value } = req.body || {}
    if (!GZ_TYPES.includes(type) || !Number.isFinite(Number(value))) return res.status(400).json({ error: 'There is nothing there to celebrate.' })
    const player = await getPlayerByUsername(String(username || ''))
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    const cheers = await addActivityCheer(player.id, { type, skill: typeof skill === 'string' ? skill : '', value: Number(value) }, cheerIds(req), req.user)
    if (cheers == null) return res.status(404).json({ error: 'That is no longer in the list.' })
    res.json({ cheers, cheered: true })
  }),
)
