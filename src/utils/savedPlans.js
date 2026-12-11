// The plans saved in this browser. Apart from utils/plannerTools.js so that counting them does not need the planner.
export const SAVED_KEY = 'tickgains-saved-plans-v1'

export function readSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
