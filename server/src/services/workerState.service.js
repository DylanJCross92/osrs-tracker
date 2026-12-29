import { pool } from '../db.js'
import { womQueueItems } from './players.service.js'
import { womAllowance } from './wiseOldMan.service.js'

// The worker runs the history imports for clans; the web service shows them on the admin Imports report. They are two processes, so the worker leaves
// a note in the database every few seconds and the web service reads it. A note older than FRESH_MS is ignored (the worker is down or restarting).
const KEY = 'imports'
export const PUBLISH_MS = 5_000
export const FRESH_MS = 30_000

export async function publishWorkerState() {
  const value = { queue: womQueueItems(), allowance: womAllowance() }
  await pool.query(
    `INSERT INTO worker_state (key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [KEY, JSON.stringify(value)],
  )
}

/** The worker's last note about its imports: { queue, allowance } or null when there is none or it is too old. */
export async function readWorkerImports() {
  const { rows } = await pool.query('SELECT value, updated_at FROM worker_state WHERE key = $1', [KEY])
  const row = rows[0]
  if (!row || Date.now() - new Date(row.updated_at).getTime() > FRESH_MS) return null
  return row.value
}

export function startWorkerStatePublisher() {
  const tick = () => publishWorkerState().catch((err) => console.error('[worker] could not publish its state:', err.message))
  tick()
  // Not unref'd: with no web server to hold it open, this is also what keeps a worker running between jobs.
  setInterval(tick, PUBLISH_MS)
}
