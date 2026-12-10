import { computed, ref } from 'vue'
import { isWinter } from '@/utils/winter'

const KEY = 'tickgains:snow-off'
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
// One for the whole page, so every picture follows the switch at once.
const off = ref(read())

/** `season`: it is winter. `snowing`: it is winter and this visitor has not turned the snow off. */
export function useWinter() {
  const season = isWinter()
  const snowing = computed(() => season && !off.value)
  function toggle() {
    off.value = !off.value
    try {
      if (off.value) localStorage.setItem(KEY, '1')
      else localStorage.removeItem(KEY)
    } catch {
      // Without storage the choice lasts until the page is reloaded.
    }
  }
  return { season, snowing, off, toggle }
}
