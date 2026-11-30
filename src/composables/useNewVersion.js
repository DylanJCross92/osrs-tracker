import { ref } from 'vue'
import { isStaleChunkError, reloadForNewVersion } from '@/utils/staleDeploy'

// After a deploy, a tab that was opened before it still runs the old files, and the old files it has not loaded yet (a Quick tools tab, say) no
// longer exist on the server. This notices that a newer version is out so the site can switch to it quietly, without anyone being asked: the next
// time the person goes to another page it is loaded fresh from the server (see updateOnNavigate), and a part that fails to load reloads the page
// itself (utils/lazyView.js). The running version is the name of the entry file in the page (/assets/index-<hash>.js); the newest is
// read from the home page's HTML. In development there is no hashed entry, and nothing here runs.
export const updateAvailable = ref(false)

const ENTRY = /\/assets\/index-[A-Za-z0-9_-]+\.js/
const MIN_GAP_MS = 60_000
const EVERY_MS = 10 * 60_000
let lastCheck = 0
let started = false

export function runningEntry() {
  if (typeof document === 'undefined') return ''
  const src = document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') || ''
  return (src.match(ENTRY) || [''])[0]
}

/** The entry file named in a page's HTML ('' when there is none). */
export const entryIn = (html) => (String(html || '').match(ENTRY) || [''])[0]

export const markUpdateAvailable = () => {
  updateAvailable.value = true
}

/** Looks at the site's home page for a newer entry file than the one running. Returns true when a newer version is out. Never throws. */
export async function checkForNewVersion({ force = false } = {}) {
  const running = runningEntry()
  if (!running || (!force && Date.now() - lastCheck < MIN_GAP_MS)) return updateAvailable.value
  lastCheck = Date.now()
  try {
    const res = await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } })
    if (!res.ok) return updateAvailable.value
    const latest = entryIn(await res.text())
    if (latest && latest !== running) markUpdateAvailable()
  } catch {
    /* offline or a blip: try again later */
  }
  return updateAvailable.value
}

/**
 * For the router, before each navigation: when a newer version is out, go to the page the person asked for with a full page load, which brings in the
 * new version, instead of moving within the old one. Nothing is shown and nothing is lost (the page was being left anyway). Returns true when it did,
 * and the navigation inside the old page should be dropped. A reload in the last half minute is never repeated, so it cannot loop.
 */
export function updateOnNavigate(to, from) {
  if (!updateAvailable.value || !from?.name || !to?.fullPath) return false
  return reloadForNewVersion(to.fullPath)
}

/** Starts watching (once): when the tab comes back into view, every ten minutes, and whenever a file fails to load because it is gone. */
export function watchForNewVersion() {
  if (started || typeof window === 'undefined' || !runningEntry()) return
  started = true
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checkForNewVersion())
  window.addEventListener('focus', () => checkForNewVersion())
  setInterval(() => document.visibilityState === 'visible' && checkForNewVersion(), EVERY_MS)
  // Vite announces a lazy file that could not be fetched: after a deploy that means the version changed.
  window.addEventListener('vite:preloadError', (e) => {
    if (isStaleChunkError(e?.payload)) markUpdateAvailable()
  })
}
