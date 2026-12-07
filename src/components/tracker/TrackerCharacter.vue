<template>
  <div class="trc">
    <p class="trc-line">
      <template v-if="character">Saved for <b>{{ characterLabel }}</b></template>
      <template v-else>Not tied to a player yet. Set your player above to save these ticks to them.</template>
    </p>
    <p v-if="character && others.length" class="trc-copy">
      <label>
        <span>Another character?</span>
        <select v-model="source">
          <option value="">Copy from…</option>
          <option v-for="o in others" :key="o" :value="o">{{ prettyCharacter(o) }}</option>
        </select>
      </label>
      <button class="btn-text" type="button" :disabled="!source" @click="copy">Copy their list</button>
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
