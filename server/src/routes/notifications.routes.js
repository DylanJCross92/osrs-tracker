import { Router } from 'express'
import { attachUser, requireUser } from './auth.routes.js'
import { getNotifications } from '../services/notifications.service.js'
import { hasRole } from '../utils/roles.js'
import { listInbox, markRead, readClaimPings } from '../services/inbox.service.js'

export const notificationsRouter = Router()

// The signed-in account's notifications (see notifications.service.js). Personal, so never cached.
notificationsRouter.get('/notifications', attachUser, requireUser, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.json(await getNotifications(req.user))
  } catch (err) {
    next(err)
  }
})

// The stored inbox: newest first, each with a read flag.
notificationsRouter.get('/inbox', attachUser, requireUser, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store')
    res.json({ items: await listInbox(req.user.id, req.query.limit) })
  } catch (err) {
    next(err)
  }
})

// Mark some (ids: [1, 2]) or all ({ all: true }) as read.
notificationsRouter.post('/inbox/read', attachUser, requireUser, async (req, res, next) => {
  try {
    await markRead(req.user.id, { ids: req.body?.ids, all: req.body?.all === true })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// The site owner opened a waiting claim from the bell: the "online now" pings for it are done with.
notificationsRouter.post('/notifications/claims/:id/reviewed', attachUser, requireUser, async (req, res, next) => {
  try {
    if (!hasRole(req.user.roles, 'admin', 'owner')) return res.status(403).json({ error: 'Not allowed.' })
    await readClaimPings(req.user.id, req.params.id)
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
