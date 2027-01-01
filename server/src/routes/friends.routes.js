import { Router } from 'express'
import { rateLimit } from '../utils/rateLimit.js'
import { attachUser, requireUser } from './auth.routes.js'
import { FriendError, cancelRequest, compareFriends, listFriends, requestFriend, respond, unlink } from '../services/friends.service.js'

export const friendsRouter = Router()

const requestLimiter = rateLimit({ windowMs: 3_600_000, max: 30, message: 'That is a lot of friend requests, try again later.' })
// The profile the person is using (an account can own several), from the app's selected profile.
const asOf = (req) => String(req.query?.as || req.body?.as || '').slice(0, 12)
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof FriendError) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

const readLimiter = rateLimit({ windowMs: 60_000, max: 60 })
const writeLimiter = rateLimit({ windowMs: 60_000, max: 30 })

// The Friends tab of the account page: the invite link's owner, who joined from it and the friends with this week's gains.
friendsRouter.get('/friends', readLimiter, attachUser, requireUser, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.json(await listFriends(req.user.id, asOf(req)))
  } catch (err) {
    next(err)
  }
})

// You and your most active friends, skill by skill (the friends comparison page).
friendsRouter.get('/friends/compare', readLimiter, attachUser, requireUser, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.json(await compareFriends(req.user.id, asOf(req)))
  } catch (err) {
    next(err)
  }
})

// Unfriend: both follows go. Answers with the new list.
friendsRouter.post('/friends/unlink', writeLimiter, attachUser, requireUser, async (req, res, next) => {
  try {
    const done = await unlink(req.user.id, req.body?.username)
    if (!done) return res.status(404).json({ error: 'That player is not one of your friends.' })
    res.set('Cache-Control', 'no-store')
    res.json(await listFriends(req.user.id, asOf(req)))
  } catch (err) {
    next(err)
  }
})

// Ask the owner of a profile to be friends. Answers { status, name, ...the new list }.
friendsRouter.post(
  '/friends/request',
  requestLimiter,
  attachUser,
  requireUser,
  handle(async (req, res) => {
    const result = await requestFriend(req.user.id, req.body?.username, asOf(req))
    res.set('Cache-Control', 'no-store')
    res.json({ ...result, list: await listFriends(req.user.id, asOf(req)) })
  }),
)

// Answer a request sent to you (accept or decline) or take back one you sent (cancel). Answers with the new list.
for (const action of ['accept', 'decline', 'cancel']) {
  friendsRouter.post(
    `/friends/requests/:id/${action}`,
    writeLimiter,
    attachUser,
    requireUser,
    handle(async (req, res) => {
      const id = Number(req.params.id)
      if (!Number.isInteger(id)) return res.status(404).json({ error: 'That request is no longer waiting.' })
      if (action === 'cancel') await cancelRequest(req.user.id, id)
      else await respond(req.user.id, id, action === 'accept', asOf(req))
      res.set('Cache-Control', 'no-store')
      res.json(await listFriends(req.user.id, asOf(req)))
    }),
  )
}
