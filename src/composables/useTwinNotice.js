import { computed, ref } from 'vue'
import { isRecent } from '@/composables/noticeLimit'

// A one-time note about OSRS Twins, shown across the top of the site (components/TwinNotice.vue) until the visitor closes it, follows it or opens Twins on
// their own. Remembered in this browser. It comes before the profile themes note (FeatureNotice), which waits until this one has been seen.
export const TWIN_NOTICE = {
  id: 'twins-2026-12',
  // Starts the day it was released and ends a month later, however long someone has been away (midnight Eastern as 5 AM UTC).
  from: Date.parse('2026-12-17T05:00:00Z'),
  until: Date.parse('2027-01-17T05:00:00Z'),
}
const KEY = 'tickgains:twin-notice-seen'

const read = () => {
  try {
    return localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const seen = ref(read())

export function useTwinNotice() {
  function dismiss() {
    if (seen.value === TWIN_NOTICE.id) return
    seen.value = TWIN_NOTICE.id
    try {
      localStorage.setItem(KEY, TWIN_NOTICE.id)
    } catch {
      /* storage unavailable: it shows again next visit */
    }
  }
  const pending = computed(() => isRecent(TWIN_NOTICE.id) && seen.value !== TWIN_NOTICE.id && Date.now() >= TWIN_NOTICE.from && Date.now() < TWIN_NOTICE.until)
  return { pending, dismiss }
}
