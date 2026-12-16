import { computed, ref, watch } from 'vue'
import { CHAR_KEY, CONFIRM_KEY, RESPECT_KEY, characterKey, charactersIn, cleanConfirmations, inheritOlderAnswers, prettyCharacter, viewFor, withView } from '@/utils/requirements'
import { SYNCED_EVENT } from '@/utils/accountData'
import { questStats } from '@/utils/questCounts'
import { questId } from '@/utils/questSlug'
import { questDonePatch, questUndonePatch } from '@/utils/questProgress'
import { useToast } from '@/composables/useToast'
import { diaryPatch, diaryStats } from '@/utils/diaryProgress'
import { activeBoostIds } from '@/data/xpBoosts'
import { setActiveBoosts } from '@/utils/xpBoostContext'

// What the player says about quests, diaries, gear and unlocks (the hiscores cannot tell us), plus whether the planner
// should skip methods they are missing something for. Kept in this browser and, when signed in, in the account.
function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}

// Every character keeps their own answers (see utils/requirements.js): `store` is the whole saved map, `confirmations` is the active character's part of it.
// Nobody picked yet, it is the shared list from before characters existed.
const store = ref(cleanConfirmations(read(CONFIRM_KEY, {})))
const character = ref(characterKey(read(CHAR_KEY, '')))
// The player's own spelling of the name, for showing (only known once they have been loaded in this visit).
const characterLabel = ref('')
const respect = ref(read(RESPECT_KEY, true) !== false)

const confirmations = computed({
  get: () => viewFor(store.value, character.value),
  set: (view) => (store.value = withView(store.value, character.value, cleanConfirmations(view))),
})
const characters = computed(() => charactersIn(store.value))

watch(store, (v) => write(CONFIRM_KEY, v), { deep: true })
watch(character, (v) => write(CHAR_KEY, v))
watch(respect, (v) => write(RESPECT_KEY, v))
// Another device changed them (account sync): pick that up.
if (typeof window !== 'undefined') {
  window.addEventListener(SYNCED_EVENT, () => {
    store.value = cleanConfirmations(read(CONFIRM_KEY, {}))
  })
}

/**
 * Whose answers the planner and tracker are using: the player loaded on the page. The first character to be used takes over the answers from before
 * characters existed. Pass '' (or nothing) to leave it as it is.
 */
function setCharacter(name) {
  const key = characterKey(name)
  if (!key) return
  character.value = key
  characterLabel.value = String(name).trim()
  const next = inheritOlderAnswers(store.value, key)
  if (next !== store.value) store.value = next
}

// The XP boosts among the answers (gear worn, diary perks) are handed to the planner, which scales the rates they apply to.
watch(confirmations, (c) => setActiveBoosts(activeBoostIds(c)), { immediate: true })

const stats = computed(() => questStats(confirmations.value))
const diaries = computed(() => diaryStats(confirmations.value))

// "A", "A and B", "A, B and C", "A, B and 2 more".
const nameList = (names) => (names.length <= 3 ? names.join(', ').replace(/, ([^,]*)$/, ' and $1') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`)

export function useRequirements() {
  /** Copy another character's answers over the active one's (for a second account that has done the same quests). */
  function copyAnswersFrom(other) {
    const from = characterKey(other)
    if (!from || from === character.value) return
    confirmations.value = viewFor(store.value, from)
  }
  /**
   * A character changed their name in game: their answers move to the new name (when the new name has none yet), and the old ones are cleared. The
   * character in use follows, so the quest tracker and planner carry on with the same list.
   */
  function renameCharacter(from, to) {
    const a = characterKey(from)
    const b = characterKey(to)
    if (!a || !b || a === b) return
    const answers = viewFor(store.value, a)
    const has = (view) => Object.values(view).some((v) => v !== 'unknown')
    if (has(answers) && !has(viewFor(store.value, b))) store.value = withView(withView(store.value, b, answers), a, {})
    if (character.value === a) {
      character.value = b
      characterLabel.value = String(to).trim()
    }
  }
  /** Answers read from the game (the RuneLite plugin) for one character, whether or not they are the one in use. */
  function applySynced(name, patch) {
    const key = characterKey(name)
    if (!key) return
    store.value = withView(store.value, key, { ...viewFor(store.value, key), ...patch })
  }
  /** Forget every answer of the active character. */
  function clearAnswers() {
    confirmations.value = {}
  }
  const label = computed(() => (characterLabel.value && characterKey(characterLabel.value) === character.value ? characterLabel.value : prettyCharacter(character.value)))

  /** answer: 'have', 'missing', or null to go back to "not sure". */
  function setAnswer(id, answer) {
    const next = { ...confirmations.value }
    if (answer === 'have' || answer === 'missing') next[id] = answer
    else if (id in next) next[id] = 'unknown'
    confirmations.value = next
  }
  /** Several answers at once ({ id: 'have' | 'missing' | null }), saved together (ticking a diary tier also ticks the ones below it). */
  function setMany(patch) {
    const next = { ...confirmations.value }
    for (const [id, answer] of Object.entries(patch)) {
      if (answer === 'have' || answer === 'missing') next[id] = answer
      else if (id in next) next[id] = 'unknown'
    }
    confirmations.value = next
  }
  /** Mark a diary tier done (or not), with the tiers below or above it that have to follow. */
  const setDiaryDone = (id, done) => setMany(diaryPatch(id, done, confirmations.value))
  const questState = (name) => confirmations.value[questId(name)] || null
  /**
   * Mark a quest finished (or not). Saved with the rest of the answers, so it follows a signed-in player everywhere. Finishing a quest means every quest
   * it needs first is finished too, so those are marked with it (and the person is told); and un-marking one clears every quest that needs it, the same way.
   */
  const setQuestDone = (name, done) => {
    if (!done) {
      const { patch, extra } = questUndonePatch(name, confirmations.value)
      setMany(patch)
      if (extra.length) useToast().showToast(`Also marked ${nameList(extra)} as not done, since ${extra.length === 1 ? 'it needs' : 'they need'} it.`, 3600)
      return
    }
    const { patch, extra } = questDonePatch(name, confirmations.value)
    setMany(patch)
    if (extra.length) useToast().showToast(`Also marked ${extra.length === 1 ? extra[0] : `${extra.length} quests it needs first`} as done.`, 3600)
  }
  return { confirmations, respect, character, characterLabel: label, characters, setCharacter, renameCharacter, copyAnswersFrom, applySynced, clearAnswers, prettyCharacter, setAnswer, setMany, questStats: stats, diaryStats: diaries, questState, setQuestDone, setDiaryDone }
}
