import { Router } from 'express'
import { getPlayerByUsername } from '../services/players.service.js'
import { rateLimit } from '../utils/rateLimit.js'
import { attachUser, requireUser } from './auth.routes.js'
import { isOwner } from '../services/profilePages.service.js'
import { GoalError, addGoal, clearProfilePlan, deleteGoal, getGoal, getShownPlanFull, pinGoal, profileGoals, recordPlanOutcome, removeShownPlan, setPlanSettings, setProfilePlan } from '../services/goals.service.js'
import { getProfileItemGoals, setProfileItemGoals } from '../services/itemGoals.service.js'
import { renderGoalCardPng } from '../services/cardImage.service.js'
import { wornThemeOf } from '../services/wornThemes.service.js'

export const goalsRouter = Router()

const writeLimiter = rateLimit({ windowMs: 3_600_000, max: 60, message: 'Too many changes, please try again later.' })

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof GoalError) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

async function playerOr404(req, res) {
  const player = await getPlayerByUsername(req.params.username)
  if (!player) {
    res.status(404).json({ error: 'That player is not being tracked yet.' })
    return null
  }
  return player
}
async function ownerOnly(req, res) {
  const player = await playerOr404(req, res)
  if (!player) return null
  if (!(await isOwner(req.user.id, player.id))) {
    res.status(403).json({ error: 'Only the profile owner can do that.' })
    return null
  }
  return player
}

const viewerOwns = async (req, player) => (req.user ? isOwner(req.user.id, player.id) : false)
// A browser's id, for counting a person who is not signed in once.
const VISITOR_RE = /^[A-Za-z0-9_-]{8,64}$/
const eventLimiter = rateLimit({ windowMs: 60_000, max: 60 })
const readLimiter = rateLimit({ windowMs: 60_000, max: 240 })

// Public: a profile's goals with live progress.
goalsRouter.get(
  '/players/:username/goals',
  attachUser,
  handle(async (req, res) => {
    const player = await playerOr404(req, res)
    if (!player) return
    res.set('Cache-Control', 'no-store')
    res.json(await profileGoals(player.id, { owner: await viewerOwns(req, player) }))
  }),
)

goalsRouter.post(
  '/players/:username/goals',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    await addGoal(player.id, req.body)
    res.status(201).json(await profileGoals(player.id, { owner: true }))
  }),
)

goalsRouter.post(
  '/players/:username/goals/:id/delete',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    await deleteGoal(player.id, Number(req.params.id))
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

goalsRouter.post(
  '/players/:username/goals/:id/pin',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    await pinGoal(player.id, Number(req.params.id), req.body?.pinned !== false)
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

// The items a profile's owner is going after, shown on the Goals tab while the owner has them on. Visitors get an empty list when they are off.
const itemGoalsLimiter = rateLimit({ windowMs: 3_600_000, max: 240, message: 'Too many changes, please try again later.' })
goalsRouter.get(
  '/players/:username/item-goals',
  attachUser,
  readLimiter,
  handle(async (req, res) => {
    const player = await playerOr404(req, res)
    if (!player) return
    res.set('Cache-Control', 'no-store')
    res.json(await getProfileItemGoals(player.id, { owner: await viewerOwns(req, player) }))
  }),
)
goalsRouter.post(
  '/players/:username/item-goals',
  attachUser,
  requireUser,
  itemGoalsLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    res.json(await setProfileItemGoals(player.id, req.body))
  }),
)

// Owner: make a whole plan the profile's goal (or update it after the plan changed), or take it off again.
goalsRouter.post(
  '/players/:username/plan',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    await setProfilePlan(player.id, req.body)
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

goalsRouter.post(
  '/players/:username/plan/delete',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    await clearProfilePlan(player.id)
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

const PLAN_ID_RE = /^[\w-]{1,40}$/

// Owner: what visitors can do with one plan shown on the profile (see the whole plan, start their own from it, see how many use it).
goalsRouter.post(
  '/players/:username/plans/:planId/settings',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    if (!PLAN_ID_RE.test(req.params.planId)) return res.status(400).json({ error: 'Unknown plan.' })
    await setPlanSettings(player.id, req.params.planId, req.body)
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

// Owner: take one plan off the profile.
goalsRouter.post(
  '/players/:username/plans/:planId/delete',
  attachUser,
  requireUser,
  writeLimiter,
  handle(async (req, res) => {
    const player = await ownerOnly(req, res)
    if (!player) return
    if (!PLAN_ID_RE.test(req.params.planId)) return res.status(400).json({ error: 'Unknown plan.' })
    await removeShownPlan(player.id, req.params.planId)
    res.json(await profileGoals(player.id, { owner: true }))
  }),
)

// The whole plan for anyone the owner lets see or use it (and for the owner).
goalsRouter.get(
  '/players/:username/plans/:planId/full',
  attachUser,
  readLimiter,
  handle(async (req, res) => {
    const player = await playerOr404(req, res)
    if (!player) return
    if (!PLAN_ID_RE.test(req.params.planId)) return res.status(404).json({ error: 'This profile has no shared plan.' })
    res.set('Cache-Control', 'no-store')
    const full = await getShownPlanFull(player.id, req.params.planId, { owner: await viewerOwns(req, player) })
    if (!full) return res.status(404).json({ error: 'This profile has no shared plan.' })
    res.json({ plan: full })
  }),
)

// Someone started ('use') or finished ('complete') their own plan from a plan shown on this profile. Only counts are kept. The owner is not counted.
goalsRouter.post(
  '/players/:username/plans/:planId/event',
  attachUser,
  eventLimiter,
  handle(async (req, res) => {
    const player = await playerOr404(req, res)
    if (!player) return
    const type = req.body?.type
    if (type !== 'use' && type !== 'complete') return res.status(400).json({ error: 'Unknown event.' })
    if (!PLAN_ID_RE.test(req.params.planId)) return res.status(404).json({ error: 'Unknown plan.' })
    if (await viewerOwns(req, player)) return res.json({ ok: true })
    const vid = typeof req.body?.vid === 'string' && VISITOR_RE.test(req.body.vid) ? req.body.vid : ''
    const who = req.user ? `user:${req.user.id}` : vid ? `visitor:${vid}` : ''
    if (!who) return res.status(400).json({ error: 'Nobody to count.' })
    res.json({ ok: await recordPlanOutcome(player.id, req.params.planId, who, type) })
  }),
)

// The share picture for one goal, drawn from the live progress.
goalsRouter.get('/players/:username/goals/:id/image.png', async (req, res, next) => {
  try {
    const player = await getPlayerByUsername(req.params.username)
    if (!player) return res.status(404).end()
    const goal = await getGoal(player.id, Number(req.params.id))
    if (!goal) return res.status(404).end()
    const png = await renderGoalCardPng({ displayName: player.displayName, goal, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})
