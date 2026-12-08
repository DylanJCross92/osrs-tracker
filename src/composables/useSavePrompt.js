import { askSignIn } from '@/composables/useSignInPrompt'
import { track } from '@/utils/analytics'

// Right after someone who is not signed in saves a plan for the first time, say once that it only lives in this browser and offer an account to keep it.
// Asked once, then not again for a month, however many plans are saved after it. Nothing is sent to them: this is a window on the page, not a message.
const KEY = 'tickgains-save-prompt-v1'
export const QUIET_DAYS = 30

/** Whether to ask now: never asked, or last asked more than QUIET_DAYS ago. `last` is the saved time (ms) or null. */
export function shouldAsk(last, now = Date.now()) {
  if (!Number.isFinite(last) || last == null) return true
  return now - last > QUIET_DAYS * 86_400_000
}

const readLast = () => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw == null ? null : Number(raw)
  } catch {
    return null
  }
}

/** Ask a visitor who has just saved their first plan to keep it with an account. Returns true when the window was opened. */
export function offerAccountAfterSave({ planName, next }) {
  if (!shouldAsk(readLast())) return false
  try {
    localStorage.setItem(KEY, String(Date.now()))
  } catch {
    // Storage blocked: the plan could not have been saved either, so there is nothing to keep.
    return false
  }
  askSignIn({
    title: 'Keep this plan safe',
    text: `"${planName}" is saved in this browser only, so clearing your browser data or switching device would lose it. A free account keeps it for you.`,
    points: ['Your plans and goals on every device', 'Your quest and diary progress and watched items come with it', 'See how far along your plan is, from your tracked XP'],
    next,
  })
  track('save_prompt_shown')
  return true
}
