import cron from 'node-cron'
import { pool } from '../db.js'
import { processClanImports } from '../services/clanImport.service.js'

// Every minute: add the next members of any clan being imported from Wise Old Man. A lock keeps two servers (a deploy runs both for a moment) from
// working the same import, and a pass that is still running is not started twice.
const LOCK_KEY = 872_431_201
let running = false

export function startClanImportJob() {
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
      if (rows[0].ok) await processClanImports()
    } catch (err) {
      console.error('[clan-import] pass failed:', err)
    } finally {
      await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {})
      lock.release()
      running = false
    }
  })
  console.log('[clan-import] job scheduled (every minute)')
}
