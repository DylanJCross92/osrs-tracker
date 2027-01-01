import { Router } from 'express'
import { rateLimit } from '../utils/rateLimit.js'
import { AuthError } from '../services/auth.service.js'
import { listAllPlayers, mergePlayers, mergePreview } from '../services/playerMerge.service.js'
import { attachUser, requireRole } from './auth.routes.js'

// Player Management (site team only): every player, and changing a player's name, which merges the profile already tracked under the new one.
export const adminPlayersRouter = Router()
const adminOnly = [attachUser, requireRole('admin', 'owner'), rateLimit({ windowMs: 60_000, max: 90 })]

const handle = (fn) => async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.json(await fn(req))
  } catch (err) {
    if (err instanceof AuthError) return res.status(err.status).json({ error: err.message, code: err.code || undefined })
    next(err)
  }
}

adminPlayersRouter.get('/admin/players', ...adminOnly, handle((req) => listAllPlayers({ q: req.query.q, sort: req.query.sort, page: req.query.page, claimed: req.query.claimed === '1', unavailable: req.query.unavailable === '1' })))
adminPlayersRouter.get('/admin/players/:id/merge', ...adminOnly, handle((req) => mergePreview(req.params.id, req.query.name)))
adminPlayersRouter.post('/admin/players/:id/merge', ...adminOnly, handle((req) => mergePlayers(req.user, req.params.id, req.body?.name, { force: req.body?.force === true })))
