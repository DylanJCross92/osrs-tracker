<template>
  <div class="qt-sbox">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
    <input ref="input" :value="modelValue" type="search" :placeholder="placeholder" :aria-label="label || placeholder" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" data-1p-ignore data-lpignore="true" @input="$emit('update:modelValue', $event.target.value)" @keydown.enter="$emit('enter')" />
    <button v-if="modelValue" type="button" class="qt-sbox-clear" aria-label="Clear the search" @click="clear">×</button>
  </div>
</template>

<script setup>
import { ref } from 'vue'

// The search field the Quick tools panel uses (the same look as its item and player search boxes): an icon, the text, and a clear button.
defineProps({ modelValue: { type: String, default: '' }, placeholder: { type: String, default: 'Search' }, label: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue', 'enter'])
const input = ref(null)
function clear() {
  emit('update:modelValue', '')
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus() })
</script>
