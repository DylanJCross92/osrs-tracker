<template>
  <div class="trc">
    <p class="trc-line">
      <template v-if="character">Ticks below are saved for <b>{{ characterLabel }}</b>. Each character keeps a list of their own.</template>
      <template v-else>These ticks are not tied to a player yet. Load a name under "What to do next" and they become that player's. Each character keeps a list of their own.</template>
    </p>
    <p v-if="character && others.length" class="trc-copy">
      <label>
        <span>Same quests as another character?</span>
        <select v-model="source">
          <option value="">Copy from…</option>
          <option v-for="o in others" :key="o" :value="o">{{ prettyCharacter(o) }}</option>
        </select>
      </label>
      <button class="btn-text" type="button" :disabled="!source" @click="copy">Copy their answers</button>
    </p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'

// Whose quests and diaries the tracker is showing, and a way to start a second character from a first one's answers.
const { character, characterLabel, characters, copyAnswersFrom, prettyCharacter } = useRequirements()
const { showToast } = useToast()
const source = ref('')
const others = computed(() => characters.value.filter((c) => c !== character.value))

function copy() {
  if (!source.value) return
  const from = prettyCharacter(source.value)
  copyAnswersFrom(source.value)
  source.value = ''
  track('requirements_copied')
  showToast(`Copied ${from}'s answers to ${characterLabel.value}. Untick anything that differs.`)
}
</script>
