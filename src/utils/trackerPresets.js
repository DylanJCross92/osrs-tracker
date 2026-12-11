// Quick set-up for the quest and diary tracker: one click marks a whole group (every free-to-play quest, every Novice quest, every Easy
// diary, the travel areas) as done, instead of ticking them one at a time. Pure functions; the tracker page applies the result with
// setMany (composables/useRequirements.js) and keeps the undo.
//
// A preset is a shortcut, not a check of what the player really did. It only ever ADDS "I have this" answers: anything already ticked stays
// ticked, and nothing is un-ticked. A quest ticked here brings the quests it needs with it, so no quest is ever marked done with a
// prerequisite left open, the same rule as ticking a diary tier also ticking the tiers below it.
import { QUEST_LIST } from '@/data/questList'
import { ALL_QUESTS, questChain } from '@/data/quests'
import { DIARY_REGIONS, DIARY_TIERS, diaryAnswer, diaryId } from '@/data/diaryIds'
import { diaryPatch } from '@/utils/diaryProgress'
import { questId, questSlug } from '@/utils/questSlug'

// How hard the Wiki rates a quest, easiest first. "Special" (Recipe for Disaster and its parts) only counts in "every quest".
const RANK = { Novice: 0, Intermediate: 1, Experienced: 2, Master: 3, Grandmaster: 4, Special: 5 }
const BY_SLUG = new Map(ALL_QUESTS.map((q) => [questSlug(q.name), q]))
// The answer ids the tracker can tick (the tracker's own list), so a preset never writes an answer the tracker cannot show.
const TICKABLE = new Set(QUEST_LIST.map((q) => questId(q.name)))
const QUESTS_ONLY = QUEST_LIST.filter((q) => q.type !== 'MQ')

/** Travel unlocks that need no level or quest, only getting there (see data/unlockInfo.js). They open the methods in those areas. */
export const AREA_UNLOCKS = ['unlock:zeah-access', 'unlock:piscarilius-access', 'unlock:port-piscarilius-access', 'unlock:desert-access', 'unlock:wilderness-access', 'unlock:kourend-library-access']

const upTo = (rank) => (q) => (RANK[BY_SLUG.get(questSlug(q.name))?.difficulty] ?? RANK.Special) <= rank

// id, label, short description, and which quests (or tiers) it covers.
export const PRESET_GROUPS = [
  {
    id: 'quests',
    label: 'Quests',
    presets: [
      { id: 'quests-f2p', label: 'Free-to-play', kind: 'quest', pick: () => QUESTS_ONLY.filter((q) => q.type === 'F') },
      { id: 'quests-novice', label: 'Novice', kind: 'quest', pick: () => QUESTS_ONLY.filter(upTo(RANK.Novice)) },
      { id: 'quests-intermediate', label: 'Up to Intermediate', kind: 'quest', pick: () => QUESTS_ONLY.filter(upTo(RANK.Intermediate)) },
      { id: 'quests-experienced', label: 'Up to Experienced', kind: 'quest', pick: () => QUESTS_ONLY.filter(upTo(RANK.Experienced)) },
      { id: 'quests-master', label: 'Up to Master', kind: 'quest', pick: () => QUESTS_ONLY.filter(upTo(RANK.Master)) },
      { id: 'quests-all', label: 'Every quest (quest cape)', kind: 'quest', pick: () => QUESTS_ONLY },
      // The quest cape asks for no miniquest, so this one is the whole list the tracker counts.
      { id: 'quests-everything', label: 'Every quest and miniquest', kind: 'quest', pick: () => QUEST_LIST },
    ],
  },
  {
    id: 'diaries',
    label: 'Achievement diaries',
    presets: DIARY_TIERS.map((t) => ({ id: `diaries-${t.key}`, label: `All ${t.label}`, kind: 'diary', tier: t.key })),
  },
  {
    id: 'areas',
    label: 'Areas',
    presets: [{ id: 'areas-travel', label: 'Zeah, desert and Wilderness', kind: 'unlock', ids: AREA_UNLOCKS }],
  },
]

const ALL_PRESETS = PRESET_GROUPS.flatMap((g) => g.presets)
export const getPreset = (id) => ALL_PRESETS.find((p) => p.id === id) || null

/** Every quest answer a list of quests puts on: the quests themselves and what each one needs first, each once. */
function withNeeded(quests) {
  const ids = new Set()
  for (const q of quests) {
    ids.add(questId(q.name))
    const info = BY_SLUG.get(questSlug(q.name))
    if (info) for (const need of questChain(info.id)) ids.add(questId(ALL_QUESTS.find((x) => x.id === need)?.name || need))
  }
  return [...ids].filter((id) => TICKABLE.has(id))
}

/**
 * What a preset would do given the player's current answers: `patch` ({ id: 'have' }) holds only what is not ticked yet, `add` is how many that
 * is, `already` how many of the group were ticked before, `total` the size of the group, and `unit` the word for them.
 */
export function presetPlan(presetId, confirmations = {}) {
  const preset = getPreset(presetId)
  if (!preset) return null
  let ids
  let patch = {}
  let unit = 'quests'
  if (preset.kind === 'quest') {
    ids = withNeeded(preset.pick())
    for (const id of ids) if (confirmations[id] !== 'have') patch[id] = 'have'
  } else if (preset.kind === 'diary') {
    unit = 'diary tiers'
    ids = DIARY_REGIONS.flatMap((r) => DIARY_TIERS.slice(0, DIARY_TIERS.findIndex((t) => t.key === preset.tier) + 1).map((t) => diaryId(r.slug, t.key)))
    // A tier brings the tiers below it (diaryPatch), and one counts as done when a higher tier is.
    for (const r of DIARY_REGIONS) Object.assign(patch, diaryPatch(diaryId(r.slug, preset.tier), true, { ...confirmations, ...patch }))
    // A tier that already counts as done (ticked, or a higher tier of its region is) needs no new answer.
    for (const id of Object.keys(patch)) if (diaryAnswer(id, confirmations) === 'have') delete patch[id]
  } else {
    unit = 'unlocks'
    ids = preset.ids
    for (const id of ids) if (confirmations[id] !== 'have') patch[id] = 'have'
  }
  const add = Object.keys(patch).length
  return { id: preset.id, label: preset.label, unit, patch, add, total: ids.length, already: ids.length - add }
}

/** The answers that put things back as they were before `patch` was applied: { id: 'have' | 'missing' | null } (null goes back to "not sure"). */
export function undoPatch(patch, confirmations = {}) {
  const undo = {}
  for (const id of Object.keys(patch)) {
    const before = confirmations[id]
    undo[id] = before === 'have' || before === 'missing' ? before : null
  }
  return undo
}
