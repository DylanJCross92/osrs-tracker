import cron from 'node-cron'
import { refreshCurves } from '../services/twin.service.js'

// Once a night (and a few minutes after a start, for a fresh deploy) every account's XP curve is brought up to date for the account twin finder.
let running = false
async function run() {
  if (running) return
  running = true
  try {
    const n = await refreshCurves()
    if (n) console.log(`[twin] curves built for ${n} players`)
  } catch (err) {
    console.error('[twin] curves failed:', err.message)
  } finally {
    running = false
  }
}

export function startTwinCurvesJob() {
  cron.schedule('40 3 * * *', run, { timezone: 'America/New_York' })
  setTimeout(run, 240_000).unref()
  console.log('[twin] nightly curves scheduled')
}
