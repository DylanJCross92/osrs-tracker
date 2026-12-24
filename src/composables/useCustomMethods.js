import { ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'
import { cleanSavedMethods, isSaved, removeMethod, savedFor, saveMethod } from '@/utils/customMethods'

// The player's own methods (utils/customMethods.js). They live in this browser, so they work signed out, and, because the key is one the account keeps in
// step (utils/accountData.js), follow a signed-in person to their other devices.
const KEY = KEYS.customMethods

function read() {
  try {
    return cleanSavedMethods(JSON.parse(localStorage.getItem(KEY) || '[]'))
  } catch {
    return []
  }
}

// Module level, so every place that shows the list shares one copy.
const list = ref(read())
const reload = () => {
  list.value = read()
}
if (typeof window !== 'undefined') {
  window.addEventListener(SYNCED_EVENT, reload)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reload()
  })
}
function persist(next) {
  list.value = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage is blocked: the list stays for this visit.
  }
}
const newId = () => `m_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`

export function useCustomMethods() {
  return {
    list,
    /** The methods saved for a skill, newest first. */
    methodsFor: (skill) => savedFor(list.value, skill),
    isSaved: (skill, custom) => isSaved(list.value, skill, custom),
    /** Saves a { name, xpPerHour, gpPerHour } for the skill (a method with that name there is updated). */
    save: (skill, custom) => persist(saveMethod(list.value, skill, custom, { id: newId(), now: new Date().toISOString() })),
    remove: (id) => persist(removeMethod(list.value, id)),
  }
}
