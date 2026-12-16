import cron from 'node-cron'
import { getWrapped, seasonYear } from '../services/wrapped.service.js'
import { refreshStandings } from '../services/wrappedStandings.service.js'

// Once a night (and shortly after a start, for a fresh deploy) every player's year is boiled down for the "more XP than 91% of players" lines.
let running = false
async function run() {
  if (running) return
  running = true
  const year = seasonYear()
  try {
    const n = await refreshStandings(year, (player) => getWrapped(player, year, { fresh: true, keep: false }))
    if (n) console.log(`[wrapped] standings for ${year}: ${n} players updated`)
  } catch (err) {
    console.error('[wrapped] standings failed:', err.message)
  } finally {
    running = false
  }
}

export function startWrappedStandingsJob() {
  cron.schedule('20 3 * * *', run, { timezone: 'America/New_York' })
  setTimeout(run, 180_000).unref()
  console.log('[wrapped] nightly standings scheduled')
}
