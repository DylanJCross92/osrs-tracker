import { computed, ref } from 'vue'
import { isRecent } from '@/composables/noticeLimit'

// A one-time note about a new feature, shown across the top of the site (components/FeatureNotice.vue) until the visitor closes it, follows it or
// finds the feature on their own. Remembered in this browser. For the next announcement, change the id, the words and the end date.
export const NOTICE = {
  id: 'themes-2026-12',
  // After this nobody needs telling, however long they have been away (midnight Eastern as 5 AM UTC).
  until: Date.parse('2027-01-08T05:00:00Z'),
  kicker: 'New on profiles',
  // Skill capes that head the note when the player's own are not known (the middle one is the only one on a phone).
  capes: ['Farming', 'Agility', 'Mining'],
}
const KEY = 'tickgains:notice-seen'

const read = () => {
  try {
    return localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const seen = ref(read())

export function useFeatureNotice() {
  function dismiss() {
    if (seen.value === NOTICE.id) return
    seen.value = NOTICE.id
    try {
      localStorage.setItem(KEY, NOTICE.id)
    } catch {
      /* storage unavailable: it shows again next visit */
    }
  }
  const pending = computed(() => isRecent(NOTICE.id) && seen.value !== NOTICE.id && Date.now() < NOTICE.until)
  return { pending, dismiss }
}
