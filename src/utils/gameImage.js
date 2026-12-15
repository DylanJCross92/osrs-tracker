import { BASE_URL } from '@/api/client'

// The game's pictures (item icons, skill capes, boss and clue icons), always from this site's own copies: see
// server/src/services/imageStore.service.js. No page may load a picture from another site (a test checks).

/** kind: 'wiki' (an inventory icon), 'render' (a cape's full drawing) or 'game' (a hiscores icon). */
export const gameImage = (kind, file) => `${BASE_URL}/images/${kind}/${encodeURIComponent(String(file).replace(/ /g, '_'))}`
