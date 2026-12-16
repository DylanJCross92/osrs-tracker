import { ref } from 'vue'
import { runeliteApi } from '@/api/runelite'
import { answersFrom, unapplied } from '@/utils/runeliteSync'
import { useRequirements } from '@/composables/useRequirements'

// Brings what the RuneLite plugin sent into this browser: each character's finished quests and diaries become that character's answers.
const APPLIED_KEY = 'tickgains-runelite-applied'
const PULL_GAP_MS = 30_000

const status = ref(null)
let lastPull = 0
let listening = false
let active = false

function readApplied() {
  try {
    const v = JSON.parse(localStorage.getItem(APPLIED_KEY) || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}
function writeApplied(v) {
  try {
    if (v) localStorage.setItem(APPLIED_KEY, JSON.stringify(v))
    else localStorage.removeItem(APPLIED_KEY)
  } catch {
    /* storage unavailable */
  }
}

/** Asks the account what the plugin has sent, and applies anything new. Never throws; returns the status, or null when it could not be read. */
export async function pullRunelite() {
  lastPull = Date.now()
  let res
  try {
    res = await runeliteApi.status()
  } catch {
    return null
  }
  if (!active || !Array.isArray(res?.characters)) return null
  status.value = res
  const todo = unapplied(res.characters, readApplied())
  if (todo.length) {
    const { applySynced } = useRequirements()
    const applied = readApplied()
    for (const c of todo) {
      applySynced(c.key, answersFrom(c))
      applied[c.key] = c.changedAt
    }
    writeApplied(applied)
  }
  return res
}

function onVisible() {
  if (active && document.visibilityState === 'visible' && Date.now() - lastPull > PULL_GAP_MS) pullRunelite()
}

/** Signed in: fetch now, and again whenever the person comes back to the tab (usually from the game). */
export function startRuneliteSync() {
  active = true
  if (!listening && typeof document !== 'undefined') {
    listening = true
    document.addEventListener('visibilitychange', onVisible)
  }
  return pullRunelite()
}

/** Signed out. */
export function stopRuneliteSync() {
  active = false
  status.value = null
  writeApplied(null)
}

export const useRuneliteSync = () => ({ status, refresh: pullRunelite })
