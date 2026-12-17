// The quests worth doing on the way to a level: the ones that hand out XP in the skill, then the ones that open a training method for it.
import { requirementsFor } from '@/data/methodRequirements'
import { getQuest, questsForSkill } from '@/data/quests'
import { methodsForSkill } from '@/data/trainingMethods'
import { isMembersSkill, questFitsBuild } from '@/utils/builds'

// A smaller reward than this is not worth a quest.
const WORTH_XP = 1000
const questIdsIn = (req) => (req.kind === 'quest' ? [req.id] : (req.quests || []).map((q) => q.id)).map((id) => id.replace(/^quest:/, '').replace(/:partial$/, ''))

/**
 * [{ id, name, xp, unlocks }]: up to `rewards` quests that give XP in the skill (most first), then up to `unlocks` that open a method usable by
 * `level` (xp 0, `unlocks` the method's name). Finished quests, and those the account cannot do, are left out.
 */
export function questsForLevel(skill, level, { done = new Set(), rules = {}, rewards = 4, unlocks = 2 } = {}) {
  const members = rules.members !== false
  const usable = (q) => q && !done.has(q.id) && (members || (q.members === false && !isMembersSkill(skill))) && questFitsBuild(q, rules)
  const out = questsForSkill(skill)
    .filter((q) => q.rewards[skill] >= WORTH_XP && usable(q))
    .slice(0, rewards)
    .map((q) => ({ id: q.id, name: q.name, xp: q.rewards[skill], unlocks: '' }))
  const listed = new Set(out.map((q) => q.id))
  let opened = 0
  for (const method of methodsForSkill(skill)) {
    if (opened >= unlocks) break
    if (method.minLevel > level || (!members && method.members !== false)) continue
    for (const id of requirementsFor(method).flatMap(questIdsIn)) {
      const q = getQuest(id)
      if (opened >= unlocks || listed.has(q?.id) || !usable(q)) continue
      listed.add(q.id)
      out.push({ id: q.id, name: q.name, xp: 0, unlocks: method.name })
      opened++
    }
  }
  return out
}
