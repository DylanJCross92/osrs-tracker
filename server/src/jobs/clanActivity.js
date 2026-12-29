import cron from 'node-cron'
import { pool } from '../db.js'
import { clansNeedingActivity, refreshClanActivity } from '../services/clanActivity.service.js'

// Every ten minutes: each clan's Activity answer (the feed and the records) is worked out and kept in the database, one clan at a time, so a clan's
// page never has to wait for it (see services/clanActivity.service.js). A lock keeps two servers (a deploy runs both for a moment) from doing the
// same pass, and a clan done in the last eight minutes is left alone.
const LOCK_KEY = 872_431_301
const REDO_AFTER_MS = 8 * 60_000
let running = false

export async function runClanActivityPass() {
  if (running) return 0
  running = true
  const lock = await pool.connect().catch(() => null)
  if (!lock) {
    running = false
    return 0
  }
  let done = 0
  try {
    const { rows } = await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])
    if (!rows[0].ok) return 0
    for (const id of await clansNeedingActivity(REDO_AFTER_MS)) {
      await refreshClanActivity({ id })
      done++
      await new Promise((resolve) => setTimeout(resolve, 250)) // a breath between clans
    }
  } catch (err) {
    console.error('[clan-activity] pass failed:', err.message)
  } finally {
    await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {})
    lock.release()
    running = false
  }
  return done
}

export function startClanActivityJob() {
  cron.schedule('*/10 * * * *', () => runClanActivityPass().then((n) => n && console.log(`[clan-activity] ${n} clan${n === 1 ? '' : 's'} refreshed`)))
  // Shortly after a start, so a fresh deploy does not leave clans waiting for the next tenth minute.
  setTimeout(() => runClanActivityPass().then((n) => n && console.log(`[clan-activity] ${n} clan${n === 1 ? '' : 's'} refreshed`)), 30_000).unref()
  console.log('[clan-activity] answers refreshed every 10 minutes')
}
