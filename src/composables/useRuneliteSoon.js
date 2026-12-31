import { computed, ref } from 'vue'
import { RUNELITE_PLUGIN } from '@/data/runelitePlugin'

// The quiet "RuneLite plugin: coming soon" lines on the dashboard and the quest tracker (components/RuneliteSoonLine.vue). They are a hint, not a
// banner: each one can be closed, and closing one closes them all for good in this browser. They go away by themselves once the plugin is live,
// when the RuneLite tab in the account takes over.
const KEY = 'tickgains-runelite-soon-hidden'
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
const hidden = ref(read())

export function useRuneliteSoon() {
  function hide() {
    hidden.value = true
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* storage unavailable: it stays hidden until the page is reloaded */
    }
  }
  return { visible: computed(() => !RUNELITE_PLUGIN.live && !hidden.value), hide }
}
