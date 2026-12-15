import { Router } from 'express'
import { storedImage } from '../services/imageStore.service.js'
import { rateLimit } from '../utils/rateLimit.js'

// The game's pictures, from the site's own copies (see services/imageStore.service.js).
export const imagesRouter = Router()
// A page of items asks for dozens at once; this only stops someone pulling thousands.
const limiter = rateLimit({ windowMs: 60_000, max: 1500, message: 'Too many pictures at once.' })

imagesRouter.get('/images/:kind/:file', limiter, async (req, res, next) => {
  try {
    const bytes = await storedImage(req.params.kind, req.params.file)
    if (!bytes) return res.set('Cache-Control', 'public, max-age=600').status(404).end()
    res.set('Cache-Control', 'public, max-age=2592000').type('png').send(bytes)
  } catch (err) {
    next(err)
  }
})
