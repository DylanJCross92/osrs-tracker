import { computed, ref } from 'vue'
import { isRecent } from '@/composables/noticeLimit'

// A one-time note about the Discord bot, shown across the top of the site (components/DiscordBotNotice.vue) until the visitor closes it or follows it.
// Remembered in this browser. It comes after the New Year resolutions note and before the others (OSRS Twins, profile themes), which wait until this one has been seen.
export const BOT_NOTICE = {
  id: 'discord-bot-2026-12',
  // Starts the day it was released and ends a month later, however long someone has been away (midnight Eastern as 5 AM UTC).
  from: Date.parse('2026-12-22T05:00:00Z'),
  until: Date.parse('2027-01-22T05:00:00Z'),
}
const KEY = 'tickgains:discord-bot-notice-seen'

const read = () => {
  try {
    return localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const seen = ref(read())

export function useDiscordBotNotice() {
  function dismiss() {
    if (seen.value === BOT_NOTICE.id) return
    seen.value = BOT_NOTICE.id
    try {
      localStorage.setItem(KEY, BOT_NOTICE.id)
    } catch {
      /* storage unavailable: it shows again next visit */
    }
  }
  const pending = computed(() => isRecent(BOT_NOTICE.id) && seen.value !== BOT_NOTICE.id && Date.now() >= BOT_NOTICE.from && Date.now() < BOT_NOTICE.until)
  return { pending, dismiss }
}
