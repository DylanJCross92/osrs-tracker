// Quests the player has finished, read from their answers about requirements (one store for everything: the quest tracker
// on the account page, "I have this" on a method's requirements, and "already done" on a quest shortcut).
import { QUEST_LIST } from '@/data/questList'
import { ALL_QUESTS } from '@/data/quests'
import { questSlug } from '@/utils/questSlug'
import { completedQuestSlugs, questStats } from '@/utils/questCounts'

export { completedQuestSlugs, questStats }

/** Ids of the quests (see data/quests.js) that are already finished, so their rewards are not counted twice. */
export function doneShortcutIds(confirmations = {}) {
  const done = completedQuestSlugs(confirmations)
  // Every quest we know, not only the ones with rewards: a quest that only had to come first is finished too.
  return ALL_QUESTS.filter((q) => done.has(questSlug(q.name))).map((q) => q.id)
}

/** Quest points earned from the quests marked done, and the most the known quests give (miniquests give none here unless the Wiki lists them). */
export function questPoints(confirmations = {}) {
  const done = completedQuestSlugs(confirmations)
  let have = 0
  let total = 0
  for (const q of QUEST_LIST) {
    const info = ALL_QUESTS.find((x) => questSlug(x.name) === q.slug)
    const qp = info?.qp || 0
    total += qp
    if (done.has(q.slug)) have += qp
  }
  return { have, total }
}
