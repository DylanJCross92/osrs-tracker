import { onBeforeUnmount, ref, watch } from 'vue'

/**
 * A number that counts up to `source()` when it first arrives (and eases to a new value when it changes).
 * Straight to the value when the visitor asked for less motion, or when there is no animation frame to use.
 */
export function useCountUp(source, { duration = 900 } = {}) {
  const shown = ref(0)
  let frame = 0
  const still = () => typeof requestAnimationFrame !== 'function' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

  watch(
    source,
    (to) => {
      const target = Number(to) || 0
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
      if (still()) {
        shown.value = target
        return
      }
      const from = shown.value
      const start = performance.now()
      const step = (t) => {
        const k = Math.min((t - start) / duration, 1)
        shown.value = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)))
        if (k < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => typeof cancelAnimationFrame === 'function' && cancelAnimationFrame(frame))
  return shown
}
