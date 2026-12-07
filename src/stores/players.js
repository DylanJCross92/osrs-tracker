import { defineStore } from 'pinia'
import { ref } from 'vue'
import { playersApi } from '@/api/players'

const MAX_WATCHED = 50
// A name read within this long is not asked for again by lookUp.
const FRESH_MS = 5 * 60_000
const NAME = /^[a-z0-9 _-]{1,12}$/
const PER_REQUEST = 20

// Something saved under a player's old name was looked up and the server said who it is now: { from, to }. The app moves what it saved (see
// composables/useRenamedNames.js).
export const RENAMED_EVENT = 'tickgains:renamed'
function announceRenames(pairs) {
  if (typeof window === 'undefined') return
  for (const [from, to] of Object.entries(pairs || {})) window.dispatchEvent(new CustomEvent(RENAMED_EVENT, { detail: { from, to } }))
}

const isImporting = (status) => status === 'pending' || status === 'running'

export const usePlayersStore = defineStore('players', () => {
  // The characters this visit has had a reason to read, never everyone: the whole list is megabytes. Normal ones and Hardcore Worlds ones apart.
  const players = ref([])
  const hardcorePlayers = ref([])
  const readAt = new Map() // name -> when its characters were last read
  const looking = new Map() // name -> the request for it that is on its way
  const renamedTo = new Map() // old name (lower case) -> what it is called now, for names that were looked up

  function put(player) {
    if (!player) return
    const target = player.mode === 'hardcore' ? hardcorePlayers : players
    target.value = [...target.value.filter((p) => p.id !== player.id), player]
  }

  const keyOf = (name) => String(name ?? '').trim().toLowerCase()

  function share(names, request) {
    const done = request.then(() => names.forEach((n) => readAt.set(n, Date.now()))).finally(() => names.forEach((n) => looking.delete(n)))
    names.forEach((n) => looking.set(n, done))
    return done
  }

  /** Reads this name afresh (its normal and Hardcore Worlds characters) and puts them in the lists: what a page about one player needs. */
  function loadPlayer(username) {
    const key = keyOf(username)
    return (
      looking.get(key) ||
      share(
        [key],
        playersApi.named(username).then(({ player, hardcore, renamedTo: now }) => {
          put(player)
          put(hardcore)
          if (now) {
            renamedTo.set(key, now)
            announceRenames({ [username]: now })
          }
        }),
      )
    )
  }

  /** Makes sure several names are in the lists (recent searches, saved plans), asking only for those not read lately. */
  function lookUp(names) {
    const wanted = [...new Set(names.map(keyOf))].filter((n) => NAME.test(n))
    const waits = []
    const due = []
    for (const name of wanted) {
      if (looking.has(name)) waits.push(looking.get(name))
      else if (!(Date.now() - readAt.get(name) < FRESH_MS)) due.push(name)
    }
    for (let i = 0; i < due.length; i += PER_REQUEST) {
      const some = due.slice(i, i + PER_REQUEST)
      waits.push(share(some, playersApi.some(some).then((res) => {
        res.players.forEach(put)
        announceRenames(res.renamed)
      })))
    }
    return Promise.all(waits)
  }

  async function addPlayer(username) {
    const { player } = await playersApi.add(username)
    put(player)
    if (isImporting(player?.womImportStatus)) watchImport(player.id)
  }

  async function refreshPlayer(id) {
    const { player } = await playersApi.refresh(id)
    put(player)
  }

  async function checkWomHistory(id) {
    const { player } = await playersApi.checkWomHistory(id)
    put(player)
    if (isImporting(player?.womImportStatus)) watchImport(player.id)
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

  /** What this name is called now when it was looked up and turned out to be an old name, else null. */
  const newNameOf = (name) => renamedTo.get(keyOf(name)) ?? null

  return { players, hardcorePlayers, newNameOf, loadPlayer, lookUp, addPlayer, refreshPlayer, checkWomHistory, fetchSnapshots, watchImport }
})
