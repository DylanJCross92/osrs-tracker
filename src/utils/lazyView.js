import { defineAsyncComponent, h } from 'vue'
import LoadFailed from '@/components/LoadFailed.vue'
import { markUpdateAvailable } from '@/composables/useNewVersion'
import { isStaleChunkError, reloadForNewVersion } from '@/utils/staleDeploy'

/**
 * A part of the page loaded when first needed (a Quick tools tab, the home page). If its file has gone because the site was updated since this tab
 * opened, the page reloads itself to get the new version (`beforeReload` can note what to give back afterwards), and until it has, the part shows a
 * short "Updating" line instead of an empty space. Only if a reload was just done and the file is still missing does it explain itself and offer a
 * reload button. A file that failed for another reason, like a dropped connection, is tried again twice first.
 */
export function lazyView(loader, { beforeReload = null, waiting = 'Updating TickGains…' } = {}) {
  return defineAsyncComponent({
    loader: () =>
      loader().catch((err) => {
        if (!isStaleChunkError(err)) throw err
        markUpdateAvailable()
        try {
          beforeReload?.()
        } catch {
          /* remembering is a courtesy */
        }
        // The reload replaces this page: keep waiting for it (the "Updating" line) rather than showing an error.
        if (reloadForNewVersion()) return new Promise(() => {})
        throw err
      }),
    // A render function: the built site has no template compiler, so a template string here would show nothing.
    loadingComponent: { render: () => h('p', { class: 'lf-updating', role: 'status' }, waiting) },
    errorComponent: LoadFailed,
    delay: 150,
    onError(err, retry, fail, attempts) {
      if (!isStaleChunkError(err) && attempts <= 2) setTimeout(retry, 700 * attempts)
      else fail()
    },
  })
}
