import { computed, reactive } from 'vue'
import { campfiresApi } from '@/api/campfires'
import { clansApi } from '@/api/clans'
import { geApi } from '@/api/ge'
import { useWatchlist } from '@/composables/useWatchlist'
import { rowsFromIndex } from '@/utils/geFormat'
import { clansFact, discoverFact, marketFact, planFact } from '@/utils/navFacts'

// A dropdown's figures are read when it is opened, and again if it is opened after this long.
const FRESH_MS = 60_000

/**
 * The live note beside each dropdown's pages. `name` is the viewer's player (a ref), `line` their next level (a ref).
 * load(id) reads what a dropdown needs; fact(id) is undefined while it is on the way, null when there is nothing to show.
 */
export function useNavFacts(name, line) {
  const { slugs } = useWatchlist()
  const read = reactive({})
  const asked = new Map()

  const sources = {
    discover: () => campfiresApi.peek(''),
    clans: async () => (await clansApi.weekly()).weekly,
    market: async () => (slugs.value.length ? rowsFromIndex((await geApi.watch(slugs.value)).items) : []),
  }

  async function load(id) {
    const source = sources[id]
    if (!source) return
    const key = id === 'market' ? slugs.value.join(',') : ''
    const last = asked.get(id)
    if (last && last.key === key && Date.now() - last.at < FRESH_MS) return
    asked.set(id, { key, at: Date.now() })
    try {
      read[id] = { data: await source() }
    } catch {
      // Asked again next time it opens.
      asked.delete(id)
      read[id] = { data: null }
    }
  }

  const facts = computed(() => ({
    discover: read.discover && discoverFact(read.discover.data),
    clans: read.clans && clansFact(read.clans.data, name.value),
    plan: planFact(line.value),
    market: slugs.value.length ? read.market && marketFact(slugs.value.length, read.market.data || []) : marketFact(0),
  }))

  return { load, fact: (id) => facts.value[id] }
}
