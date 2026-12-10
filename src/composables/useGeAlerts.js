import { ref } from 'vue'
import { KEYS, SYNCED_EVENT } from '@/utils/accountData'
import { track } from '@/utils/analytics'
import { MAX_ALERTS, checkNewAlert } from '@/utils/priceAlerts'

// The price alerts someone has set (see utils/priceAlerts.js). Kept in this browser and, because the key is one the account keeps in step,
// on the account too. They only reach anyone when signed in, as the check runs on the server.
const KEY = KEYS.geAlerts

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(raw)
      ? raw.filter((a) => a && typeof a.id === 'string' && typeof a.slug === 'string' && (a.dir === 'above' || a.dir === 'below') && Number.isInteger(a.price)).slice(0, MAX_ALERTS)
      : []
  } catch {
    return []
  }
}

const alerts = ref(read())
const reload = () => {
  alerts.value = read()
}
if (typeof window !== 'undefined') {
  window.addEventListener(SYNCED_EVENT, reload)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) reload()
  })
}
function save(next) {
  alerts.value = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* kept for this visit only */
  }
}
export const reloadGeAlerts = reload

const newId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function useGeAlerts() {
  const forItem = (slug) => alerts.value.filter((a) => a.slug === slug)
  /** Adds an alert. Returns { alert } or { error }. */
  function add({ slug, dir, price, current }) {
    const res = checkNewAlert({ dir, price, current, existing: alerts.value, slug })
    if (res.error) return res
    const alert = { id: newId(), slug, ...res.alert }
    save([...alerts.value, alert])
    track('item_alert_set', { dir })
    return { alert }
  }
  function remove(id) {
    save(alerts.value.filter((a) => a.id !== id))
  }
  return { alerts, forItem, add, remove }
}
