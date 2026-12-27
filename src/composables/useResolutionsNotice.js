import { computed, ref } from 'vue'
import { isRecent } from '@/composables/noticeLimit'

// A one-time note about the New Year resolutions page, shown across the top of the site (components/ResolutionsNotice.vue) until the visitor closes it
// or follows it. Remembered in this browser. It comes first: the other notes (Discord bot, OSRS Twins, profile themes) wait until this one has been seen.
export const RESOLUTIONS_NOTICE = {
  id: 'resolutions-2026-12',
  // Starts the day it was released and ends once the year is under way, however long someone has been away (midnight Eastern as 5 AM UTC).
  from: Date.parse('2026-12-26T05:00:00Z'),
  until: Date.parse('2027-01-31T05:00:00Z'),
}
const KEY = 'tickgains:resolutions-notice-seen'

const read = () => {
  try {
    return localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const seen = ref(read())

export function useResolutionsNotice() {
  function dismiss() {
    if (seen.value === RESOLUTIONS_NOTICE.id) return
    seen.value = RESOLUTIONS_NOTICE.id
    try {
      localStorage.setItem(KEY, RESOLUTIONS_NOTICE.id)
    } catch {
      /* storage unavailable: it shows again next visit */
    }
  }
  const pending = computed(() => isRecent(RESOLUTIONS_NOTICE.id) && seen.value !== RESOLUTIONS_NOTICE.id && Date.now() >= RESOLUTIONS_NOTICE.from && Date.now() < RESOLUTIONS_NOTICE.until)
  return { pending, dismiss }
}
