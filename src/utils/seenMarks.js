import { KEYS } from '@/utils/accountData'

// Small "seen this" and "done that" marks, kept in the set the site already syncs to an account (so a signed-in account has each one once, on every
// device) and in this browser for a visitor. A mark is just an id.
export function readMarks() {
  try {
    const list = JSON.parse(localStorage.getItem(KEYS.dismissed) || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
export const hasMark = (id) => readMarks().includes(id)
export function addMark(id) {
  try {
    const list = readMarks()
    if (list.includes(id)) return
    localStorage.setItem(KEYS.dismissed, JSON.stringify([...list, id].slice(-200)))
  } catch {
    /* storage unavailable: the mark is lost, which is harmless */
  }
}
