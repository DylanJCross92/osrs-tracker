import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

// Infinite scroll: put `sentinel` on a marker under a list, and `more` runs whenever it comes within a screen or so of view. `count` is how much is
// showing now. Where the browser cannot watch for that (`canObserve` false), the page offers a button instead.
export function useMoreOnScroll(more, count) {
  const sentinel = ref(null)
  const canObserve = typeof IntersectionObserver !== 'undefined'
  let watcher = null
  watch(
    sentinel,
    (el) => {
      watcher?.disconnect()
      watcher = null
      if (!el || !canObserve) return
      watcher = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { rootMargin: '600px 0px' })
      watcher.observe(el)
    },
    { flush: 'post' },
  )
  // An observer only speaks up when something changes, so once more is in, look again in case the marker is still in view.
  watch(count, () =>
    nextTick(() => {
      const el = sentinel.value
      if (!el || !watcher) return
      watcher.unobserve(el)
      watcher.observe(el)
    }),
  )
  onBeforeUnmount(() => watcher?.disconnect())
  return { sentinel, canObserve }
}
