<template>
  <header class="sv2-pghead">
    <div class="sv2-sec-head">
      <h2 class="sv2-h">{{ title }}</h2>
      <span v-if="aside">{{ aside }}</span>
    </div>
    <p v-if="line" class="sv2-headline">{{ line }}</p>
    <p v-else-if="line === null" class="sv2-headline is-sk" aria-busy="true" aria-label="Loading"><span class="sv2-sk-line" /></p>
  </header>
</template>

<script setup>
// The top of every statistics page, the same on all of them: the name of the page, then one line with the most important facts about its numbers.
// line: the sentence; null while the numbers load (a skeleton holds its place); '' when there is nothing to say (the page shows its own message).
defineProps({ title: { type: String, required: true }, line: { type: String, default: '' }, aside: { type: String, default: '' } })
</script>
