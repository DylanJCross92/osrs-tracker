import { Router } from 'express'
import { rateLimit } from '../utils/rateLimit.js'
import { getPlayerByUsername } from '../services/players.service.js'
import { getWeeklyCardData, freezeWeeklyCard, getFrozenCard } from '../services/cards.service.js'
import { renderWeeklyCardPng, renderTwinPng, renderChallengeCardPng, renderProfileCardPng, renderLevel99CardPng, renderMilestoneCardPng, renderWrappedCardPng, renderWrappedLinkPng, renderWrappedPromoCardPng, renderWrappedVersusPng } from '../services/cardImage.service.js'
import { getWrapped, wantedYear } from '../services/wrapped.service.js'
import { getTwin } from '../services/twin.service.js'
import { getLevel99Card } from '../services/level99.service.js'
import { getMilestoneCard } from '../services/milestoneCard.service.js'
import { getProfileCardData } from '../services/profileCard.service.js'
import { getAvatar } from '../services/profilePages.service.js'
import { wornThemeOf } from '../services/wornThemes.service.js'

export const cardsRouter = Router()

// Every picture costs real memory to draw, so one address cannot ask for more than a steady stream of them.
const imageLimiter = rateLimit({ windowMs: 60_000, max: 90, message: 'Too many pictures requested, try again in a minute.' })

// ?mode=hardcore (or ?world=hardcore) asks for a name's Hardcore Worlds character; otherwise the normal one, or the Hardcore Worlds one when that is all there is.
export const wantedMode = (req) => (req.query.mode === 'hardcore' || req.query.world === 'hardcore' ? 'hardcore' : 'main')

async function resolvePlayer(req, res) {
  const player = await getPlayerByUsername(req.params.username, wantedMode(req))
  if (!player) {
    res.status(404).json({ error: 'Player not found.' })
    return null
  }
  return player
}

// Live weekly card data, always the trailing 7 days as of the request, for
// whichever skill is selected (?skill=, default 'Overall').
cardsRouter.get('/players/:username/card/weekly/data', async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getWeeklyCardData(player.id, req.query.skill, req.query.period)
    if (!data) return res.status(404).json({ error: 'Nothing to show yet for this player.' })
    res.json(data)
  } catch (err) {
    next(err)
  }
})

// The picture a profile link unfurls into (Discord, X, iMessage): picture, level, XP, rank and this week's gain.
cardsRouter.get('/players/:username/card/profile/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getProfileCardData(player)
    if (!data) return res.status(404).end()
    const png = await renderProfileCardPng({ ...data, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    // The link carries a version (?v=) that changes with each new snapshot, so previews refresh but stay cached between.
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// The congratulations card for a skill the player has at 99 (?skill=). 404 for a skill they have not got to 99.
cardsRouter.get('/players/:username/card/level99/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getLevel99Card(player, req.query.skill, { preview: req.query.preview === '1' })
    if (!data) return res.status(404).end()
    const png = await renderLevel99CardPng({ ...data, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// The card for another big milestone (?key=200m-mining, total-level-2000, total-xp-1b). 404 for one they have not reached.
cardsRouter.get('/players/:username/card/milestone/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getMilestoneCard(player, req.query.key, { preview: req.query.preview === '1' })
    if (!data) return res.status(404).end()
    const png = await renderMilestoneCardPng({ ...data, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// The picture for a link to the Wrapped landing page (no player in it).
cardsRouter.get('/wrapped/image.png', imageLimiter, async (req, res, next) => {
  try {
    const png = await renderWrappedPromoCardPng(wantedYear(req.query.year))
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=3600')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// A player's year in review (?year=, default this year): the numbers the Wrapped story is drawn from. 404 when there is not enough of a year to show yet.
cardsRouter.get('/players/:username/wrapped', async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getWrapped(player, wantedYear(req.query.year))
    // A player added a moment ago still has their Wise Old Man history coming in: not "nothing to show" yet, so the page waits and asks again.
    if (!data && (player.womImportStatus === 'pending' || player.womImportStatus === 'running')) {
      res.set('Cache-Control', 'no-store')
      return res.json({ importing: true })
    }
    if (!data) return res.status(404).json({ error: 'Not enough of this year to look back on yet.' })
    res.set('Cache-Control', 'public, max-age=60')
    res.json(data)
  } catch (err) {
    next(err)
  }
})

// A player's own uploaded picture as a data URI, for the share pictures (a WebP upload falls back to the generated avatar).
async function photoOf(player) {
  const avatar = await getAvatar(player.id)
  return avatar && (avatar.type === 'image/jpeg' || avatar.type === 'image/png') ? `data:${avatar.type};base64,${Buffer.from(avatar.data).toString('base64')}` : null
}

// Two players' years side by side: the picture a challenge link with both names unfurls into.
cardsRouter.get('/players/:username/wrapped/vs/:other/image.png', imageLimiter, async (req, res, next) => {
  try {
    const [player, other] = await Promise.all([getPlayerByUsername(req.params.username), getPlayerByUsername(req.params.other)])
    if (!player || !other) return res.status(404).end()
    const year = wantedYear(req.query.year)
    const [a, b] = await Promise.all([getWrapped(player, year), getWrapped(other, year)])
    if (!a || !b) return res.status(404).end()
    const [photoA, photoB] = await Promise.all([photoOf(player), photoOf(other)])
    const png = await renderWrappedVersusPng({ ...a, photo: photoA }, { ...b, photo: photoB })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// A player and their account twin: the picture a twin link unfurls into (?with=<name> for a chosen pair). 404 until there is a twin to show.
cardsRouter.get('/players/:username/twin/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await getPlayerByUsername(req.params.username)
    if (!player) return res.status(404).end()
    const data = await getTwin(player, { withName: String(req.query.with || '').slice(0, 30), kind: String(req.query.kind || '') })
    if (data.status !== 'ok') return res.status(404).end()
    const other = await getPlayerByUsername(data.twin.username)
    const photos = await Promise.all([photoOf(player), other ? photoOf(other) : null])
    const shape = req.query.shape === 'square' || req.query.shape === 'story' ? req.query.shape : 'wide'
    // Worded as the player's own find unless the link says it is someone else's (me=0), or it is a chosen pair.
    const png = await renderTwinPng({ ...data, photos }, { shape, firstPerson: req.query.me !== '0' })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    if (req.query.download === '1') res.set('Content-Disposition', `attachment; filename="tickgains-twin-${player.username}${shape === 'wide' ? '' : `-${shape}`}.png"`)
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// One picture from the year in review (?slide=summary|xp|skill|day|streak|levels|nines|milestones|bosses|extras|persona, ?year=). A slide is the story's own
// portrait shape, or 9:16 with ?shape=story. ?shape=wide is the landscape card a shared link unfurls into.
cardsRouter.get('/players/:username/wrapped/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getWrapped(player, wantedYear(req.query.year))
    if (!data) return res.status(404).end()
    const slide = data.slides.includes(req.query.slide) ? req.query.slide : 'summary'
    // The start slide shows the player's own uploaded picture, as the story does (a WebP upload falls back to the generated one).
    const wide = req.query.shape === 'wide'
    const photo = slide === 'summary' || wide ? await photoOf(player) : null
    const card = { ...data, photo, theme: await wornThemeOf(player.id) }
    const png = wide ? await renderWrappedLinkPng(card) : await renderWrappedCardPng(card, slide, { tall: req.query.shape === 'story' })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    if (req.query.download === '1') res.set('Content-Disposition', `attachment; filename="tickgains-wrapped-${data.year}-${slide}.png"`)
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// The picture a challenge link unfurls into: this player's week, drawn from live numbers.
cardsRouter.get('/players/:username/challenge/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getWeeklyCardData(player.id, 'Overall', 'week')
    if (!data) return res.status(404).end()
    const png = await renderChallengeCardPng({ ...data, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=300')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

cardsRouter.get('/players/:username/card/weekly/image.png', imageLimiter, async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const data = await getWeeklyCardData(player.id, req.query.skill, req.query.period)
    if (!data) return res.status(404).end()
    const png = await renderWeeklyCardPng({ ...data, theme: await wornThemeOf(player.id) })
    res.set('Content-Type', 'image/png')
    // Never cache, this is the "live" card, so a reload after refreshing
    // hiscores (or just the data moving on) should always show current
    // numbers, not whatever the browser already has for this same URL.
    res.set('Cache-Control', 'no-store')
    res.send(png)
  } catch (err) {
    next(err)
  }
})

// Freezes the player's current weekly numbers (for the given skill, default
// 'Overall') into a permanent share link.
cardsRouter.post('/players/:username/card/weekly/freeze', async (req, res, next) => {
  try {
    const player = await resolvePlayer(req, res)
    if (!player) return
    const frozen = await freezeWeeklyCard(player.id, req.body?.skill, req.body?.period)
    if (!frozen) return res.status(404).json({ error: 'Nothing to share yet for this player.' })
    res.status(201).json(frozen)
  } catch (err) {
    next(err)
  }
})

cardsRouter.get('/cards/:slug', async (req, res, next) => {
  try {
    const card = await getFrozenCard(req.params.slug)
    if (!card) return res.status(404).json({ error: 'Card not found.' })
    res.json(card)
  } catch (err) {
    next(err)
  }
})

cardsRouter.get('/cards/:slug/image.png', imageLimiter, async (req, res, next) => {
  try {
    const card = await getFrozenCard(req.params.slug)
    if (!card) return res.status(404).end()
    const png = await renderWeeklyCardPng(card)
    res.set('Content-Type', 'image/png')
    res.set('Cache-Control', 'public, max-age=31536000, immutable') // frozen, never changes
    res.send(png)
  } catch (err) {
    next(err)
  }
})
