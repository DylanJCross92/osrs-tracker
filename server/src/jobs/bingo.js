import cron from 'node-cron'
import { bingoTick } from '../services/bingo.service.js'

// Every minute: start bingos whose time has come, give late players their starting numbers, count the tiles (every fifth pass) and finish the ones
// that are over. Each pass is cheap when there is nothing to do (a couple of small queries).
export function startBingoJob() {
  cron.schedule('* * * * *', () => {
    bingoTick().catch((err) => console.error('[bingo] pass failed:', err))
  })
  console.log('[bingo] start/score/finish job scheduled (every minute)')
}
