import { useAvatarsStore } from '@/stores/avatars'

/** Players the hiscores have not had for several days in a row (see server/src/utils/hiscoresMiss.js), for marking them wherever they show up. */
export function useOffHiscores() {
  const store = useAvatarsStore()
  store.ensureLoaded()
  /** How many days in a row the hiscores did not have this player; 0 for anyone they do. */
  const daysOff = (name) => store.offHiscores[String(name).toLowerCase()] || 0
  const explainOff = (days) => (days ? `The OSRS hiscores have not had this name for ${days} days in a row. Most likely they changed their name in game, but it can be something else. Their history stops where it was last seen.` : '')
  return { daysOff, explainOff }
}
