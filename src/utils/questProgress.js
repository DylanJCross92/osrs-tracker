// Quests the player has finished, read from their answers about requirements (one store for everything: the quest tracker
// on the account page, "I have this" on a method's requirements, and "already done" on a quest shortcut).
import { QUEST_LIST } from '@/data/questList'
import { ALL_QUESTS, getQuest, questChain } from '@/data/quests'
import { questId, questSlug } from '@/utils/questSlug'
import { completedQuestSlugs, questStats } from '@/utils/questCounts'

export { completedQuestSlugs, questStats }

/** Ids of the quests (see data/quests.js) that are already finished, so their rewards are not counted twice. */
export function doneShortcutIds(confirmations = {}) {
  const done = completedQuestSlugs(confirmations)
  // Every quest we know, not only the ones with rewards: a quest that only had to come first is finished too.
  return ALL_QUESTS.filter((q) => done.has(questSlug(q.name))).map((q) => q.id)
}

/**
 * What to save when a quest is marked done: the quest and every quest that has to be finished before it (all the way back), each as 'have'.
 * Returns { patch, extra }: `patch` is for setMany, `extra` the names of the quests that were not marked done yet and come along with it.
 */
export function questDonePatch(name, confirmations = {}) {
  const patch = { [questId(name)]: 'have' }
  const extra = []
  const quest = ALL_QUESTS.find((x) => questSlug(x.name) === questSlug(name))
  for (const id of quest ? questChain(quest.id) : []) {
    const needed = getQuest(id)
    if (!needed || questSlug(needed.name) === questSlug(name)) continue
    const key = questId(needed.name)
    patch[key] = 'have'
    if (confirmations[key] !== 'have') extra.push(needed.name)
  }
  return { patch, extra }
}

/**
 * What to save when a quest is marked not done: the quest, and every quest that needs it first (all the way up), each cleared, since those cannot stand
 * as done without it. Returns { patch, extra }: `patch` is for setMany, `extra` the names of the done quests that were cleared along with it.
 */
export function questUndonePatch(name, confirmations = {}) {
  const patch = { [questId(name)]: null }
  const extra = []
  const quest = ALL_QUESTS.find((x) => questSlug(x.name) === questSlug(name))
  if (!quest) return { patch, extra }
  for (const x of ALL_QUESTS) {
    if (x.id === quest.id || !questChain(x.id).includes(quest.id)) continue
    const key = questId(x.name)
    patch[key] = null
    if (confirmations[key] === 'have') extra.push(x.name)
  }
  return { patch, extra }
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
