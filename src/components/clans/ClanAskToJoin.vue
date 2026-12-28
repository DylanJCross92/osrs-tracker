<template>
  <div class="cj">
    <div v-if="done" class="cj-done" role="status">
      <span class="cj-done-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5" /></svg></span>
      <div>
        <b>{{ done.status === 'member' ? (done.alreadyMember ? `${done.player.displayName} is already in ${done.name}.` : `${done.player.displayName} is in ${done.name}.`) : (done.alreadyRequested ? 'Your request is already waiting.' : 'Request sent.') }}</b>
        <p v-if="done.status === 'pending'">{{ done.player.displayName }} joins {{ done.name }} once its owner or a moderator approves it. Nothing else to do.</p>
        <p v-else-if="instant">You are in this week's race. XP you gained since the race started counts, if TickGains was already tracking you. Otherwise it counts from when you joined.</p>
      </div>
    </div>

    <template v-else>
      <PlannerPlayerBox
        v-model:username="typed"
        :player="player"
        :editing="false"
        :looking-up="loading"
        :lookup-error="error"
        :suggestions="suggestions"
        :show-recent="focused && !typed.trim()"
        @submit="submit"
        @change="change"
        @pick="pick"
        @focus="focused = true"
        @blur="onBlur"
      >
        <template #hint>
          <p v-if="loading" class="pt-hint">Loading stats…</p>
          <p v-else-if="player && !alreadyIn" class="pt-hint">{{ instant ? 'Join with this player.' : 'Ask to join with this player.' }}</p>
          <p v-else-if="player" class="pt-hint">Change the name to enter someone else.</p>
          <p v-else class="pt-hint">Enter your RuneScape name. Press Enter to load it.</p>
        </template>
      </PlannerPlayerBox>
      <p v-if="problem" class="auth-error" role="alert">{{ problem }}</p>
      <!-- What the clan asks for, and once a player is loaded, how they measure up -->
      <div v-if="shownChecks.length && !alreadyIn && !instant" class="cj-reqs">
        <p class="cj-reqs-title">{{ player ? (unmet.length ? 'This player does not meet everything yet' : 'This player meets everything the clan asks for') : 'To join, this clan asks for' }}</p>
        <RequirementChecks :checks="shownChecks" :plain="!player || !check?.checks" label="What the clan asks for" />
        <p v-if="blocked" class="cj-reqs-note">This clan only takes requests from players who meet these.</p>
      </div>
      <p v-if="alreadyIn" class="cj-in" role="status">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
        <span><b>{{ player.displayName }}</b> {{ instant ? 'is in this week\'s race.' : 'is already in this clan.' }}</span>
      </p>
      <button v-else class="btn btn-primary cj-go" type="button" :disabled="busy || !player || blocked" @click="send">{{ busy ? 'Sending…' : instant ? 'Join the race' : 'Ask to join' }}</button>
      <p v-if="!instant && !alreadyIn" class="cj-note">The clan's owner or a moderator approves every request. No account needed.</p>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import RequirementChecks from '@/components/clans/RequirementChecks.vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { playersApi } from '@/api/players'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { track } from '@/utils/analytics'

// Asking to join a clan from its page or the Clans page: the site's usual name box (typeahead, recent players, a new name added in one go),
// then one button. `instant` is for a clan that lets everyone in (the weekly race), where there is no approval to wait for.
const props = defineProps({
  slug: { type: String, required: true },
  instant: { type: Boolean, default: false },
  from: { type: String, default: 'clan_page' },
  // Lower case names already in the clan, so a player who is in is told so instead of being asked to join again.
  members: { type: Array, default: () => [] },
  // What the clan asks for ({ items, enforce }), so it shows before a name is entered. Once a player is loaded the answer comes from the clan itself.
  requirements: { type: Object, default: null },
})
const emit = defineEmits(['joined'])

const { player, loading, error, load, clear } = useTrackerPlayer()
const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
const busy = ref(false)
const problem = ref('')
// Set once it went through: { status, name, player, alreadyMember, alreadyRequested }.
const done = ref(null)
// How the loaded player measures up to what the clan asks: { requirements, checks } from the clan, or null until asked.
const check = ref(null)
const asked = computed(() => check.value?.requirements || props.requirements || { items: [], enforce: false })
const shownChecks = computed(() => (check.value?.checks?.length ? check.value.checks : asked.value.items.map((r) => ({ ...r, have: null, met: null }))))
const unmet = computed(() => (check.value?.checks || []).filter((c) => c.met === false))
const blocked = computed(() => Boolean(player.value) && asked.value.enforce && unmet.value.length > 0)
let checkFor = ''
watch(
  () => player.value?.username,
  async (name) => {
    check.value = null
    checkFor = name || ''
    if (!name || props.instant) return
    try {
      const res = await clansApi.requirementCheck(props.slug, name)
      if (checkFor === name) check.value = res
    } catch {
      // Without an answer the list simply stays as the clan wrote it.
    }
  },
)
const alreadyIn = computed(() => Boolean(player.value && props.members.includes(player.value.username.toLowerCase())))

const submit = () => {
  suggestions.value = []
  load(typed.value, { typed: true })
}
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
function change() {
  clear()
  typed.value = ''
  problem.value = ''
}
function pick(p) {
  suggestions.value = []
  typed.value = p.displayName || p.username
  load(typed.value, { typed: true })
}
function onBlur() {
  focused.value = false
  if (!player.value && typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && load(typed.value, { typed: true }), 150)
}
onBeforeUnmount(() => clearTimeout(suggestTimer))

async function send() {
  if (busy.value || !player.value) return
  busy.value = true
  problem.value = ''
  try {
    const res = await clansApi.request(props.slug, player.value.username)
    track('clan_join_request', { status: res.status, verified: res.verified, from: props.from })
    done.value = res
    if (res.status === 'member') emit('joined', res)
  } catch (err) {
    problem.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
</script>
