// How many quests the player has finished. Apart from utils/questProgress.js because every page needs these counts, and only the short list of
// quest names: the full quest data is large and is left to the pages that use it.
import { QUEST_LIST } from '@/data/questList'

/** Slugs of quests answered "have". A partial-progress answer is not a finished quest. */
export function completedQuestSlugs(confirmations = {}) {
  const out = new Set()
  for (const [id, v] of Object.entries(confirmations)) {
    if (v === 'have' && id.startsWith('quest:') && !id.endsWith(':partial')) out.add(id.slice('quest:'.length))
  }
  return out
}

/** Totals for the tracker: how many of the known quests are marked done, overall and by type. */
export function questStats(confirmations = {}) {
  const done = completedQuestSlugs(confirmations)
  const by = { F: { done: 0, total: 0 }, M: { done: 0, total: 0 }, MQ: { done: 0, total: 0 } }
  for (const q of QUEST_LIST) {
    by[q.type].total++
    if (done.has(q.slug)) by[q.type].done++
  }
  const total = QUEST_LIST.length
  const count = by.F.done + by.M.done + by.MQ.done
  return { done: count, total, pct: total ? count / total : 0, by }
}
