import { clientIp } from '../utils/clientIp.js'
import { Router } from 'express'
import { CampfireError, getCampfires, getFire, getFireCard, getKept, getResult, sayAtFire, warmHands } from '../services/campfires.service.js'
import { visitorHash } from '../services/milestones.service.js'
import { renderCampfireCardPng, renderCampfireResultPng } from '../services/cardImage.service.js'
import { getAvatar } from '../services/profilePages.service.js'
import { rateLimit } from '../utils/rateLimit.js'
import { isSweeping, refreshCampfirePlayers } from '../jobs/sync.js'
import { attachUser } from './auth.routes.js'

export const campfiresRouter = Router()

const readLimiter = rateLimit({ windowMs: 60_000, max: 120 })
const warmLimiter = rateLimit({ windowMs: 3_600_000, max: 120, message: 'Your hands are warm enough for now. Try again later.' })
const sayLimiter = rateLimit({ windowMs: 3_600_000, max: 60, message: 'That is a lot of talking, try again later.' })

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof CampfireError || err.status === 503) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

const nameOf = (v) => (typeof v === 'string' && /^[A-Za-z0-9 _-]{1,12}$/.test(v.trim()) ? v.trim() : '')

// Every fire burning today, and what the viewer's player (?me=) has put on them. Asking also brings the players' XP up to date in the
// background (see jobs/sync.js); `updating` says that is going on, and the page asks again shortly. A glance from another page (?peek=1) does not.
campfiresRouter.get(
  '/campfires',
  readLimiter,
  handle(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const me = nameOf(req.query.me)
    if (!req.query.peek) refreshCampfirePlayers({ me })
    const fires = await getCampfires({ me })
    res.json({ ...fires, updating: isSweeping() })
  }),
)

campfiresRouter.get(
  '/campfires/:skill',
  readLimiter,
  handle(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json(await getFire(req.params.skill, { me: nameOf(req.query.me), visitor: visitorHash(clientIp(req)) }))
  }),
)

// The picture shared from a fire (?player= adds that player's part).
campfiresRouter.get(
  '/campfires/:skill/card.png',
  readLimiter,
  handle(async (req, res) => {
    const png = await renderCampfireCardPng(await getFireCard(req.params.skill, nameOf(req.query.player)))
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=120')
    res.send(png)
  }),
)

// The picture of a finished day and its Firekeeper (?skill= for one fire's; without it, the biggest).
campfiresRouter.get(
  '/campfires/results/:day/card.png',
  readLimiter,
  handle(async (req, res) => {
    const result = await getResult(String(req.params.day), String(req.query.skill || ''))
    // The Firekeeper's own uploaded picture, when it is of a kind that can be drawn (a WebP upload falls back to the generated one).
    const avatar = result.keeperId ? await getAvatar(result.keeperId) : null
    const photo = avatar && (avatar.type === 'image/jpeg' || avatar.type === 'image/png') ? `data:${avatar.type};base64,${Buffer.from(avatar.data).toString('base64')}` : null
    const png = await renderCampfireResultPng({ ...result, photo })
    res.set('Content-Type', 'image/png')
    // The day is over, so only a changed profile picture can change this.
    res.set('Cache-Control', 'public, max-age=3600')
    res.send(png)
  }),
)

// The fires a player kept yesterday (the mark on their profile).
campfiresRouter.get(
  '/campfire-keepers/:name',
  readLimiter,
  handle(async (req, res) => {
    const name = nameOf(req.params.name)
    res.set('Cache-Control', 'public, max-age=60')
    res.json(name ? await getKept(name) : { day: '', fires: [] })
  }),
)

// Warm your hands: { on: false } takes it back.
campfiresRouter.post(
  '/campfires/:skill/warm',
  warmLimiter,
  handle(async (req, res) => {
    res.json(await warmHands(req.params.skill, visitorHash(clientIp(req)), req.body?.on !== false))
  }),
)

campfiresRouter.post(
  '/campfires/:skill/say',
  sayLimiter,
  attachUser,
  handle(async (req, res) => {
    res.json(await sayAtFire(req.params.skill, String(req.body?.phrase || ''), visitorHash(clientIp(req)), req.user?.id ?? null))
  }),
)
