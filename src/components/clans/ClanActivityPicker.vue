<template>
  <div ref="root" class="cap">
    <span class="cap-label" :id="`cap-label-${uid}`">{{ bossesOnly ? 'Any boss' : 'Boss or activity' }}</span>
    <div class="cap-box">
      <button type="button" class="cap-trigger" :class="{ open }" aria-haspopup="listbox" :aria-expanded="open" :aria-labelledby="`cap-label-${uid} cap-value-${uid}`" @click="toggle">
        <img v-if="current?.icon" :src="current.icon" alt="" width="22" height="22" />
        <span :id="`cap-value-${uid}`" class="cap-value" :class="{ placeholder: !current }">{{ current ? current.label : (bossesOnly ? 'Choose a boss' : 'Choose a boss or activity') }}</span>
        <svg class="cap-caret" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>

      <div v-if="open" class="cap-panel" @keydown.esc.stop.prevent="close(true)">
        <input ref="search" v-model="query" type="search" placeholder="Search, like Zulrah or Master clues" autocomplete="off" data-1p-ignore aria-label="Search bosses and activities" @keydown.enter.prevent="shown[0] && pick(shown[0])" />
        <p v-if="loading" class="cap-note">Loading the list…</p>
        <p v-else-if="failed" class="cap-note is-error" role="alert">Could not load the list. Close this and try again.</p>
        <ul v-else class="cap-list" role="listbox" aria-label="Bosses and activities">
          <li v-for="a in shown" :key="a.name" role="presentation">
            <button type="button" class="cap-item" :class="{ on: a.name === modelValue }" role="option" :aria-selected="a.name === modelValue" @click="pick(a)">
              <img v-if="a.icon" :src="a.icon" alt="" width="24" height="24" loading="lazy" />
              <span v-else class="cap-blank" aria-hidden="true" />
              <b>{{ a.label }}</b>
              <small>{{ a.kind }}</small>
            </button>
          </li>
          <li v-if="!shown.length" class="cap-note">Nothing matches "{{ query }}".</li>
        </ul>
      </div>
    </div>
    <p v-if="!hideNote" class="cap-note">Everyone is counted from their score at the start, so kills before it do not count.</p>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { playersApi } from '@/api/players'
import { activityIcon, activityLabel, isBoss, isClue, isRaceable } from '@/utils/hiscoreActivities'

const props = defineProps({ modelValue: { type: String, default: '' }, bossesOnly: { type: Boolean, default: false }, hideNote: { type: Boolean, default: false } })
const uid = useId()
const emit = defineEmits(['update:modelValue'])

const loading = ref(true)
const failed = ref(false)
const all = ref([])
const query = ref('')
const open = ref(false)
const root = ref(null)
const search = ref(null)
const trigger = () => root.value?.querySelector('.cap-trigger')

const current = computed(() => all.value.find((a) => a.name === props.modelValue) || null)
async function toggle() {
  if (open.value) return close()
  open.value = true
  query.value = ''
  await nextTick()
  search.value?.focus()
  root.value?.querySelector('.cap-item.on')?.scrollIntoView({ block: 'nearest' })
}
function close(refocus = false) {
  open.value = false
  if (refocus) nextTick(() => trigger()?.focus())
}
function pick(a) {
  emit('update:modelValue', a.name)
  close(true)
}
const onDocClick = (e) => {
  if (open.value && root.value && !root.value.contains(e.target)) open.value = false
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

onMounted(async () => {
  try {
    const { activities } = await playersApi.activityBoards()
    // Bosses first (the most tracked first), then clues, then the rest.
    const kind = (n) => (isBoss(n) ? 0 : isClue(n) ? 1 : 2)
    all.value = (activities || [])
      .filter((a) => isRaceable(a.name) && (!props.bossesOnly || isBoss(a.name)))
      .sort((a, b) => kind(a.name) - kind(b.name) || b.players - a.players || a.name.localeCompare(b.name))
      .map((a) => ({ name: a.name, label: activityLabel(a.name), icon: activityIcon(a.name), kind: isBoss(a.name) ? 'Boss' : isClue(a.name) ? 'Clues' : 'Other', players: a.players }))
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? all.value.filter((a) => a.label.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)) : all.value
})
</script>
