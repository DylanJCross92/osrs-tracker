import { Router } from 'express'
import { rateLimit } from '../utils/rateLimit.js'
import { getPlayerByUsername } from '../services/players.service.js'
import { getTwin } from '../services/twin.service.js'

export const twinRouter = Router()

// Working out a twin reads a lot of curves, so one address cannot ask for more than a steady stream of them.
const limiter = rateLimit({ windowMs: 60_000, max: 40, message: 'Too many twin look-ups, try again in a minute.' })

// A player's account twin (?with=<name> asks for how they match a particular player instead of their closest).
twinRouter.get('/players/:username/twin', limiter, async (req, res, next) => {
  try {
    const player = await getPlayerByUsername(req.params.username)
    if (!player) return res.status(404).json({ error: 'Player not found.' })
    res.json(await getTwin(player, { withName: String(req.query.with || '').slice(0, 30), kind: String(req.query.kind || '') }))
  } catch (err) {
    next(err)
  }
})
