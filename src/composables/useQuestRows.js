import { computed } from 'vue'
import { QUEST_LIST } from '@/data/questList'
import { getQuest } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { levelAtXp, xpAtLevel } from '@/utils/planner'
import { questSlug } from '@/utils/questSlug'
import { unlocksFor } from '@/utils/trackerUnlocks'
import { shortfalls } from '@/utils/trackerSuggestions'
import { formatXp } from '@/utils/osrsSkills'

// Every quest with what the tracker knows about it: its details, whether it is done, and (once a player's levels are known) whether they can start it.
// Shared by the tracker's list, its summary counts and its detail panel.
const xpOf = (info) => (info ? Object.values(info.rewards).reduce((s, n) => s + n, 0) : 0)
const xpText = (info) => (info ? Object.entries(info.rewards).map(([k, v]) => `${formatXp(v)} ${k}`).join(', ') : '')
// Quest ids in data/quests.js are the slug of the name, except three old ones; the tracker's own slug always comes from the name.
const slugOfId = (id) => (getQuest(id) ? questSlug(getQuest(id).name) : id)

// The facts about each quest, once. What changes with the player's answers and levels is read in `rows`.
const BASE = QUEST_LIST.map((q) => {
  const info = getQuest(q.slug)
  return { ...q, info, unlocks: unlocksFor(q.id), xp: xpOf(info), xpText: xpText(info), prereq: info ? info.requires.map((id) => getQuest(id)?.name).filter(Boolean) : [] }
})

export function useQuestRows() {
  const { confirmations } = useRequirements()
  const { levels, xp: playerXp } = useTrackerPlayer()

  // The level the reward takes the player to, and how far through the next one it leaves them.
  const levelChange = (skill, reward) => {
    const have = playerXp.value?.[skill]
    if (have == null) return null
    const from = levelAtXp(have, true)
    const to = levelAtXp(have + reward, true)
    const span = to >= 99 ? 0 : xpAtLevel(to + 1) - xpAtLevel(to)
    return { from, to, gain: to - from, pct: span ? Math.round(((have + reward - xpAtLevel(to)) / span) * 100) : 100 }
  }
  const levelsGained = (info) => (info && playerXp.value ? Object.entries(info.rewards).reduce((sum, [skill, reward]) => sum + (levelChange(skill, reward)?.gain || 0), 0) : 0)

  const doneSlugs = computed(() => new Set(BASE.filter((r) => confirmations.value[r.id] === 'have').map((r) => r.slug)))
  const rows = computed(() =>
    BASE.map((r) => {
      const done = confirmations.value[r.id] === 'have'
      const gaps = shortfalls(r.info?.reqs, levels.value)
      const firstUndone = r.info ? r.info.requires.filter((id) => !doneSlugs.value.has(slugOfId(id))) : []
      // 'ready' / 'locked' only when a player's levels are known and the quest has details to check.
      const ready = levels.value && r.info && !r.info.incomplete ? (gaps.length || firstUndone.length ? 'locked' : 'ready') : null
      const lockText = [gaps.length ? gaps.map((g) => `${g.need} ${g.skill} (you are ${g.have})`).join(', ') : '', firstUndone.length ? `Quests first: ${firstUndone.map((id) => getQuest(id).name).join(', ')}` : ''].filter(Boolean).join('. ')
      const lockShort = gaps.length ? `${gaps[0].need} ${gaps[0].skill}${gaps.length > 1 ? ` +${gaps.length - 1}` : ''}` : 'a quest first'
      return { ...r, done, state: confirmations.value[r.id] || null, ready, lockText, lockShort, skillsShort: gaps.length, questsFirst: firstUndone.length, gain: levelsGained(r.info) }
    }),
  )
  const readyCount = computed(() => rows.value.filter((r) => !r.done && r.ready === 'ready').length)

  return { rows, readyCount, levels, levelChange }
}
