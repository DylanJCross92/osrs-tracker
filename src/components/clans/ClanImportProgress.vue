<template>
  <!-- Shown to the owner and moderators of a clan that was imported: how many members are in, and what could not be added -->
  <section v-if="info && (info.status === 'running' || info.skippedCount || info.historyFilling)" class="cimp-strip" :class="{ 'is-quiet': info.status !== 'running' }" aria-live="polite" aria-label="Import from Wise Old Man">
    <template v-if="info.status === 'running'">
      <b>Adding your members from Wise Old Man</b>
      <span>{{ done }} of {{ info.total }} done. You can use the clan while this finishes, and new people appear here as they are added.</span>
      <span class="cimp-bar" aria-hidden="true"><i :style="{ width: `${percent}%` }" /></span>
    </template>
    <template v-else>
      <b>{{ info.status === 'failed' ? 'Some members could not be added in time' : 'Imported from Wise Old Man' }}</b>
      <span v-if="info.historyFilling">{{ info.historyFilling }} {{ info.historyFilling === 1 ? 'member is' : 'members are' }} still getting their past progress from Wise Old Man, so weekly gains fill in over the next while.</span>
    </template>
    <div v-if="info.skippedCount" class="cimp-skipped">
      <button type="button" class="btn-text cimp-toggle" :aria-expanded="open" @click="open = !open">{{ info.skippedCount }} {{ info.skippedCount === 1 ? 'name was' : 'names were' }} not added {{ open ? '↑' : '↓' }}</button>
      <ul v-if="open">
        <li v-for="s in info.skipped" :key="s.name + s.reason"><b>{{ s.name }}</b> <span>{{ s.reason }}</span></li>
      </ul>
      <p v-if="open" class="cimp-hint">A renamed player can be added by their new name with Add a player below.</p>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { clansApi } from '@/api/clans'

// Polls while the import runs, and one more time after, so the "not added" list is final. `done` tells the page to reload its member list.
const props = defineProps({ slug: { type: String, required: true } })
const emit = defineEmits(['progress'])
const info = ref(null)
const open = ref(false)
let timer = null
let last = -1

const done = computed(() => (info.value ? info.value.total - info.value.remaining : 0))
const percent = computed(() => (info.value?.total ? Math.min(100, Math.round((done.value / info.value.total) * 100)) : 0))

async function load() {
  try {
    const { import: next } = await clansApi.importProgress(props.slug)
    info.value = next
    // The members list changes as people are added: ask the page to refresh it when the count moved.
    if (next && next.added !== last) {
      if (last !== -1) emit('progress')
      last = next.added
    }
    if (next?.status === 'running') timer = setTimeout(load, 8000)
  } catch {
    timer = setTimeout(load, 20000)
  }
}
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>
