import { ref, toValue, watch } from 'vue'
import { campfiresApi } from '@/api/campfires'

/**
 * Today's fires, for the links to them on other pages. `me` (a name, a ref or a getter) also gets what that player has on the fires;
 * `stamp` is anything whose change means they should be read again. Stays null if they cannot be read, so the link still stands.
 */
export function useCampfireGlance(me = '', stamp = null) {
  const data = ref(null)
  let asked = 0
  watch(
    [() => toValue(me), () => toValue(stamp)],
    async ([name], before) => {
      // Someone else's figures must not show under a new name while theirs are on the way.
      if (before?.[0] !== undefined && before[0] !== name) data.value = null
      const turn = ++asked
      try {
        const res = await campfiresApi.peek(name)
        if (turn === asked) data.value = res
      } catch {
        /* the link reads fine without today's fires */
      }
    },
    { immediate: true },
  )
  return data
}
