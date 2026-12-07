import { computed, ref, watch } from 'vue'
import { profilePageApi } from '@/api/profilePage'
import { authReady, useAuth } from '@/composables/useAuth'
import { NOTICE, useFeatureNotice } from '@/composables/useFeatureNotice'
import { useRivals } from '@/composables/useRivals'

const WEAR = 'Wear your skill cape on your profile'
const capesWord = (n) => `${n} skill cape${n === 1 ? '' : 's'}`

/** The capes a player has earned, the most trained first. */
export function earnedCapes(choices) {
  const xp = (skill) => Number(choices.facts?.skills?.[skill]?.xp) || 0
  return (choices.unlocked || []).filter((k) => k.startsWith('skill99:')).map((k) => k.slice(8)).sort((a, b) => xp(b) - xp(a))
}

// Three pictures, with the player's best cape in the middle.
function headed(capes) {
  if (!capes.length) return NOTICE.capes
  const spare = NOTICE.capes.filter((c) => !capes.includes(c))
  const [best, second = spare.shift(), third = spare.shift()] = capes
  return [second, best, third]
}

/**
 * What the note about profile themes says, using the player's own numbers: the visitor's claimed profile, else the unclaimed profile being
 * looked at or the name saved in this browser. Null until that is known, so the words never change under the reader.
 */
export function useThemeNote(route, wanted) {
  const { selectedProfile } = useAuth()
  const { me } = useRivals()
  const { dismiss } = useFeatureNotice()
  const authKnown = ref(false)
  authReady().finally(() => (authKnown.value = true))

  const mine = computed(() => selectedProfile.value?.username || '')
  const viewed = computed(() => (route.name === 'playerDetail' ? String(route.params.username || '') : ''))
  const names = computed(() => {
    if (mine.value) return [mine.value]
    const list = [viewed.value, me.value].filter(Boolean)
    return list.filter((n, i) => list.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i)
  })

  const asked = new Map()
  function choicesFor(name) {
    const key = name.toLowerCase()
    if (!asked.has(key)) {
      asked.set(key, profilePageApi.themes(name).catch(() => {
        asked.delete(key)
        return null
      }))
    }
    return asked.get(key)
  }
  const linkTo = (name) => {
    const here = viewed.value.toLowerCase() === name.toLowerCase()
    return { name: 'playerDetail', params: here ? route.params : { username: name }, query: { ...(here ? route.query : {}), themes: '1' } }
  }

  const note = ref(null)
  let turn = 0
  watch(
    [wanted, authKnown, () => `${mine.value}|${names.value.join('|')}`],
    async () => {
      if (!wanted.value || !authKnown.value) return
      const mineNow = mine.value
      const at = ++turn
      for (const name of names.value) {
        const choices = await choicesFor(name)
        if (at !== turn) return
        if (!choices) continue
        const capes = earnedCapes(choices)
        if (mineNow) {
          // Already wearing one: there is nothing to tell.
          if (choices.theme) return dismiss()
          const fire = choices.unlocked.includes('firekeeper') ? ', or your Firekeeper flames' : ''
          note.value = capes.length
            ? { kind: 'mine', title: `You've unlocked ${capesWord(capes.length)}`, text: `Pick the one your profile wears${fire}.`, label: 'Try one on', to: linkTo(name), capes: headed(capes) }
            : { kind: 'mine', title: 'Profile themes are here', text: fire ? 'Your campfire wins unlocked Firekeeper.' : 'New colors now, and a skill cape at every 99.', label: 'See themes', to: linkTo(name), capes: headed(capes) }
          return
        }
        if (choices.claimed) continue
        const text = capes.length ? `${choices.name} has earned ${capesWord(capes.length)}.` : `See how they look on ${choices.name}.`
        note.value = { kind: 'unclaimed', title: WEAR, text, label: 'Try one on', to: linkTo(name), capes: headed(capes) }
        return
      }
      note.value = { kind: 'general', title: WEAR, text: 'Open any unclaimed player and press Theme.', label: '', to: null, capes: NOTICE.capes }
    },
    { immediate: true },
  )
  return note
}
