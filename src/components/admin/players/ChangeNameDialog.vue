<template>
  <Teleport to="body">
    <div class="modal-overlay ap-overlay" @pointerdown.self="close">
      <div ref="card" class="modal-card ap-card" role="dialog" aria-modal="true" :aria-label="`Change the name of ${player.displayName}`">
        <div class="share-modal-header">
          <span class="ap-kicker">Change name</span>
          <button class="btn-text" type="button" aria-label="Close" @click="close">✕</button>
        </div>
        <h3 class="ap-title">{{ player.displayName }}</h3>
        <p class="ap-lead">Enter the new in-game name. Anything already tracked under it is merged into this profile.</p>

        <PlannerPlayerBox
          :username="typed"
          :looking-up="checking"
          :suggestions="suggestions"
          :popover="false"
          placeholder="New in-game name"
          @update:username="type"
          @submit="check(typed)"
          @pick="(p) => check(p.displayName || p.username)"
        >
          <template #hint>
            <p class="pt-hint">{{ checking ? 'Checking the name…' : 'Press Enter to check the name, or pick a tracked player.' }}</p>
          </template>
        </PlannerPlayerBox>

        <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>

        <template v-if="preview">
          <div class="ap-sides" :class="{ 'is-one': !preview.to }">
            <section v-for="side in sides" :key="side.title" class="ap-side">
              <h4>{{ side.title }}</h4>
              <b class="ap-side-name">{{ side.data.displayName }}</b>
              <dl>
                <template v-for="[label, value] in facts(side.data)" :key="label">
                  <dt>{{ label }}</dt>
                  <dd>{{ value }}</dd>
                </template>
              </dl>
            </section>
          </div>
          <p class="ap-result">
            <template v-if="preview.to">Both become one profile called <b>{{ preview.newName }}</b>, with the history, followers, goals and plans of each. "{{ player.displayName }}" keeps leading to it.</template>
            <template v-else>Nothing is tracked under <b>{{ preview.newName }}</b> yet, so this profile is renamed. "{{ player.displayName }}" keeps leading to it.</template>
          </p>
          <p v-if="preview.leftOut" class="ap-note">{{ preview.leftOut }} of the newer profile's {{ preview.to.snapshots }} snapshots repeat or contradict the older history and are left out.</p>
          <p v-if="preview.verified" class="ap-verified" role="status">Every skill has at least as much experience as this profile already had, so it is likely the same character.</p>
          <p v-for="w in preview.blockers" :key="w" class="cl-banner is-error" role="alert">{{ w }}</p>
          <template v-if="!preview.blockers.length && preview.warnings.length">
            <ul class="ap-warnings">
              <li v-for="w in preview.warnings" :key="w">{{ w }}</li>
            </ul>
            <label class="ap-force"><input v-model="force" type="checkbox" /> Go ahead anyway</label>
          </template>
          <p class="ap-note">This cannot be undone.</p>
        </template>

        <div class="ap-foot">
          <button class="btn btn-primary" type="button" :disabled="!ready" @click="merge">{{ saving ? 'Working…' : preview && preview.to ? 'Merge and rename' : 'Change name' }}</button>
          <button class="btn btn-ghost" type="button" :disabled="saving" @click="close">Cancel</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { adminPlayersApi } from '@/api/adminPlayers'
import { playersApi } from '@/api/players'
import { formatXp } from '@/utils/osrsSkills'

const props = defineProps({ player: { type: Object, required: true } })
const emit = defineEmits(['close', 'done'])

const typed = ref('')
const suggestions = ref([])
const preview = ref(null)
const force = ref(false)
const checking = ref(false)
const saving = ref(false)
const error = ref('')

// Typeahead among tracked players, the same as everywhere else. A new name that is not tracked yet is typed and entered.
let timer = null
let asked = 0
function type(value) {
  typed.value = value
  preview.value = null
  error.value = ''
  asked++
  clearTimeout(timer)
  const term = value.trim()
  if (term.length < 2) return (suggestions.value = [])
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if (typed.value.trim() === term) suggestions.value = rows.filter((r) => r.username.toLowerCase() !== props.player.username.toLowerCase())
    } catch {
      suggestions.value = []
    }
  }, 250)
}

async function check(name) {
  const term = String(name || '').trim()
  if (!term) return
  typed.value = term
  clearTimeout(timer)
  suggestions.value = []
  preview.value = null
  force.value = false
  error.value = ''
  checking.value = true
  const mine = ++asked
  try {
    const result = await adminPlayersApi.preview(props.player.id, term)
    if (mine === asked) preview.value = result
  } catch (err) {
    if (mine === asked) error.value = err.message
  } finally {
    checking.value = false
  }
}

const sides = computed(() => [
  { title: preview.value.to ? 'Keeps the history' : 'This profile', data: preview.value.from },
  ...(preview.value.to ? [{ title: 'Merges in', data: preview.value.to }] : []),
])
const day = (d) => (d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'never')
const facts = (s) => [
  ['Total level', s.level == null ? 'unknown' : s.level.toLocaleString('en-US')],
  ['XP', s.xp == null ? 'unknown' : formatXp(s.xp)],
  ['Snapshots', s.snapshots.toLocaleString('en-US')],
  ['History', s.first ? `${day(s.first)} to ${day(s.last)}` : 'none'],
  ['Owner', s.owner || 'not claimed'],
  ['Followers', s.followers],
  ['Goals and plans', `${s.goals} and ${s.plans}`],
  ['Clans', s.clans],
]

const ready = computed(() => Boolean(preview.value) && !saving.value && !preview.value.blockers.length && (!preview.value.warnings.length || force.value))
async function merge() {
  if (!ready.value) return
  saving.value = true
  error.value = ''
  try {
    const result = await adminPlayersApi.merge(props.player.id, preview.value.newName, force.value)
    emit('done', `"${props.player.displayName}" is now "${result.username}"${result.merged ? ', with the newer profile merged in' : ''}.`)
  } catch (err) {
    error.value = err.message
    saving.value = false
  }
}

function close() {
  if (!saving.value) emit('close')
}
const onKey = (e) => e.key === 'Escape' && close()
const card = ref(null)
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  // The new name is the only thing to do first, so the box is ready to type in.
  await nextTick()
  card.value?.querySelector('input')?.focus()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  clearTimeout(timer)
})
</script>
