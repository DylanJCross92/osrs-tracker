<template>
  <Teleport to="body">
    <div class="modal-overlay cib-overlay" @click.self="emit('close')">
      <div ref="card" class="modal-card cib" role="alertdialog" aria-modal="true" aria-labelledby="cib-h" aria-describedby="cib-why" tabindex="-1">
        <span class="cib-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        </span>
        <h2 id="cib-h" class="cib-title">Only this group's leaders can import it</h2>
        <p id="cib-why" class="cib-why">{{ why }}</p>
        <div v-if="blocked.leaders?.length" class="cib-who">
          <span class="cib-who-k">{{ blocked.reason === 'claim' ? 'Leaders and moderators' : 'Ask one of its leaders' }}</span>
          <ul class="cib-names"><li v-for="n in blocked.leaders" :key="n">{{ n }}</li></ul>
        </div>
        <div class="cib-actions">
          <RouterLink v-if="blocked.reason === 'claim'" class="btn btn-primary" to="/" @click="emit('leave')">Claim your player</RouterLink>
          <button class="btn" :class="blocked.reason === 'claim' ? 'btn-ghost' : 'btn-primary'" type="button" @click="emit('close')">Use a different group</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

// Why someone cannot import a Wise Old Man group: they have not claimed a player yet, or none of the players they claimed leads the group.
// It opens over the page on its own, because a line of red text under the form is easy to miss.
const props = defineProps({ blocked: { type: Object, required: true } })
const emit = defineEmits(['close', 'leave'])
const card = ref(null)

const list = (names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`)
const why = computed(() => {
  const b = props.blocked
  if (b.reason === 'claim') return 'TickGains needs to know which player is yours. Claim your RuneScape name, then come back.'
  if (b.memberOf?.length) return `${list(b.memberOf)} ${b.memberOf.length === 1 ? 'is' : 'are'} a regular member of this group on Wise Old Man, not a leader or moderator.`
  return 'None of the players you have claimed is in this group on Wise Old Man.'
})

// Escape closes only this dialog, not the form behind it.
const onKey = (e) => {
  if (e.key !== 'Escape') return
  e.stopImmediatePropagation()
  emit('close')
}
onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  nextTick(() => card.value?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<style>
/* Used by: components/clans/ClanImportBlocked.vue */
.cib-overlay { z-index: 1300; }
.cib { width: min(440px, calc(100vw - 32px)); display: grid; gap: 12px; justify-items: center; text-align: center; padding: 28px 24px 22px; outline: none; border-color: var(--gold); box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6); }
.cib-icon { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; border: 1px solid var(--gold); color: var(--gold); background: rgba(240, 201, 106, 0.08); }
.cib-title { margin: 4px 0 0; font-size: 1.25rem; line-height: 1.25; color: var(--text); }
.cib-why { margin: 0; color: var(--muted); line-height: 1.55; }
.cib-who { display: grid; gap: 8px; justify-items: center; min-width: 0; max-width: 100%; padding-top: 12px; border-top: 1px solid var(--border); width: 100%; }
.cib-who-k { color: var(--muted); font-size: 0.74rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.cib-names { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.cib-names li { padding: 2px 10px; border: 1px solid var(--border); border-radius: 999px; color: var(--text); font-size: 0.85rem; overflow-wrap: anywhere; }
.cib-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 6px; width: 100%; }
</style>
