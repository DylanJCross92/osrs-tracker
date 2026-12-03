import { defineStore } from 'pinia'
import { ref } from 'vue'
import { playersApi } from '@/api/players'

// The whole list is large, so it is read again only now and then; a player who is added or refreshed is swapped into it on their own.
const LIST_STALE_MS = 5 * 60_000
const MAX_WATCHED = 50

const isImporting = (status) => status === 'pending' || status === 'running'

// The same order the server sends: most xp gained today first, then by name.
function byDayGain(a, b) {
  const gain = (p) => p.gains?.day?.xp ?? -Infinity
  if (gain(b) !== gain(a)) return gain(b) - gain(a)
  return String(a.displayName ?? '').localeCompare(String(b.displayName ?? ''))
}

export const usePlayersStore = defineStore('players', () => {
  const players = ref([])
  // Hardcore Worlds characters, loaded only when a page asks for them.
  const hardcorePlayers = ref([])
  const hardcoreLoaded = ref(false)
  const loaded = ref(false)
  let loadedAt = 0
  let firstLoad = null
  // Players changed while a list was on its way: that list was made before the change, so they are put back over it.
  let changes = 0
  const changed = new Map()

  async function readList() {
    const since = changes
    const rows = await playersApi.list()
    const newer = [...changed.values()].filter((c) => c.at > since && c.player.mode !== 'hardcore').map((c) => c.player)
    players.value = newer.reduce(withPlayer, rows)
    loaded.value = true
    loadedAt = Date.now()
  }

  /** Reads the whole list. Several parts of a page asking at once, before there is one, share the one request. */
  function loadPlayers() {
    if (loaded.value) return readList()
    firstLoad ||= readList().finally(() => (firstLoad = null))
    return firstLoad
  }

  async function loadHardcore() {
    hardcorePlayers.value = await playersApi.hardcoreList()
    hardcoreLoaded.value = true
  }

  const looking = new Map() // name -> the request for it that is on its way

  /**
   * Reads just this name (its normal and Hardcore Worlds characters) and puts them in the lists: all a profile or the dashboard needs, so
   * neither waits for every tracked player. `loaded` stays false: the lists are still only complete once loadPlayers / loadHardcore ran.
   */
  function loadPlayer(username) {
    const key = String(username).toLowerCase()
    if (!looking.has(key)) {
      const request = playersApi
        .named(username)
        .then(({ player, hardcore }) => {
          put(player)
          put(hardcore)
        })
        .finally(() => looking.delete(key))
      looking.set(key, request)
    }
    return looking.get(key)
  }

  function withPlayer(list, player) {
    return [...list.filter((p) => p.id !== player.id), player].sort(byDayGain)
  }

  function put(player) {
    if (!player) return
    changed.set(player.id, { at: ++changes, player })
    const target = player.mode === 'hardcore' ? hardcorePlayers : players
    target.value = withPlayer(target.value, player)
  }

  async function addPlayer(username) {
    const { player } = await playersApi.add(username)
    put(player)
    if (isImporting(player?.womImportStatus)) watchImport(player.id)
  }

  async function refreshPlayer(id) {
    const { player } = await playersApi.refresh(id)
    put(player)
    // Everyone else on the list moves on too: a list that has been held a while is read again, without anything waiting for it.
    if (loaded.value && Date.now() - loadedAt > LIST_STALE_MS) loadPlayers().catch(() => {})
  }

  async function checkWomHistory(id) {
    const { player } = await playersApi.checkWomHistory(id)
    put(player)
    if (isImporting(player?.womImportStatus)) watchImport(player.id)
  }

  async function syncAll() {
    players.value = await playersApi.syncAll()
  }

  function fetchSnapshots(id) {
    return playersApi.snapshots(id)
  }

  // --- waiting for a history import ------------------------------------------------------------------------------------------------
  // A Wise Old Man import runs in the background on the server and can wait a long time in the queue. A page that shows one asks about just
  // that player: every few seconds at first, less often the longer it takes, one request at a time, and not at all while the tab is hidden.
  const watched = new Map() // id -> when the page started waiting
  let timer = null
  let asking = false

  function watchImport(id) {
    if (!id || watched.has(id) || watched.size >= MAX_WATCHED) return
    watched.set(id, Date.now())
    // A new wait starts the quick pace again, even if an older one had slowed down.
    clearTimeout(timer)
    timer = null
    schedule()
  }

  function schedule() {
    if (timer || asking || !watched.size) return
    const waited = Date.now() - Math.max(...watched.values())
    timer = setTimeout(ask, waited < 2 * 60_000 ? 5_000 : waited < 10 * 60_000 ? 15_000 : 30_000)
  }

  async function ask() {
    timer = null
    if (typeof document === 'undefined' || !document.hidden) {
      asking = true
      try {
        for (const row of await playersApi.importStatus([...watched.keys()])) {
          const player = [...players.value, ...hardcorePlayers.value].find((p) => p.id === row.id)
          if (player) Object.assign(player, row)
          if (!isImporting(row.womImportStatus)) watched.delete(row.id)
        }
      } catch {
        /* asked again next time */
      } finally {
        asking = false
      }
    }
    schedule()
  }

  return { players, loaded, hardcorePlayers, hardcoreLoaded, loadHardcore, loadPlayers, loadPlayer, addPlayer, refreshPlayer, checkWomHistory, syncAll, fetchSnapshots, watchImport }
})
