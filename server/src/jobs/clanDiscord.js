import cron from 'node-cron'
import { pool } from '../db.js'
import { flushClanEvents, queueWeeklyRecaps } from '../services/clanDiscord.service.js'
import { queueCalendarReminders } from '../services/clanCalendar.service.js'
import { APP_TIMEZONE } from '../utils/dates.js'

// Every minute: queue the calendar reminders that are due, then post what the connected clans have waiting (competitions starting and finishing, 99s,
// calendar reminders, the weekly recap) to their Discord channels.
// Monday morning at 6:05 (the site's day starts at 6), each clan with the recap on gets the week's recap queued. A lock keeps two servers from posting the same thing.
const LOCK_KEY = 872_431_202
let running = false

export function startClanDiscordJob() {
  cron.schedule('* * * * *', async () => {
    if (running) return
    running = true
    const lock = await pool.connect().catch(() => null)
    if (!lock) {
      running = false
      return
    }
    try {
      const { rows } = await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])
      if (rows[0].ok) {
        await queueCalendarReminders().catch((err) => console.error('[clan-calendar] reminders failed:', err.message))
        await flushClanEvents()
      }
    } catch (err) {
      console.error('[clan-discord] pass failed:', err)
    } finally {
      await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {})
      lock.release()
      running = false
    }
  })
  cron.schedule('5 6 * * 1', () => queueWeeklyRecaps().catch((err) => console.error('[clan-discord] weekly recaps failed:', err.message)), { timezone: APP_TIMEZONE })
  console.log('[clan-discord] posting job scheduled (every minute, recaps on Mondays)')
}
