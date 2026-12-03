import { computed, ref } from 'vue'

// A one-time note about a new feature, shown across the top of the site (components/FeatureNotice.vue) until the visitor closes it, follows it or
// finds the feature on their own. Remembered in this browser. For the next announcement, change the id, the words and the end date.
export const NOTICE = {
  id: 'bosses-2026-12',
  // After this nobody needs telling, however long they have been away (midnight Eastern as 5 AM UTC).
  until: Date.parse('2026-12-18T05:00:00Z'),
  kicker: 'New on profiles',
  title: 'Bosses, clues and minigames',
  // One short line under the title: the note has to stay small on a phone.
  text: 'Kill counts, ranks and what you have gained.',
  // Hiscores activities whose pictures head the note.
  pictures: ['Zulrah', 'Vorkath', 'Clue Scrolls (all)'],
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
  const pending = computed(() => seen.value !== NOTICE.id && Date.now() < NOTICE.until)
  return { pending, dismiss }
}
