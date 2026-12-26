<template>
  <section class="uu" aria-labelledby="uu-h">
    <h2 id="uu-h" class="uu-title">
      <button type="button" class="uu-toggle" :aria-expanded="open" aria-controls="uu-body" @click="toggle">
        <span class="uu-chev" :class="{ on: open }" aria-hidden="true">›</span>
        <span class="uu-toggle-text">What people use and where their time goes<small v-if="data && !open">{{ headline }}</small></span>
      </button>
    </h2>
    <div v-if="open" id="uu-body" class="uu-body">
      <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
      <p v-else-if="!data" class="st-empty">Loading…</p>
      <p v-else-if="!data.people" class="st-empty">No signed-up account did anything in the last {{ days }} days.</p>
      <template v-else>
        <p class="uu-facts">
          <b>{{ count(data.people, 'account') }}</b> did something in the last {{ days }} days, about <b>{{ duration(totalMs) }}</b> in all over <b>{{ count(data.visits, 'visit') }}</b>.
        </p>
        <UsageLists :data="data" />
        <p class="st-note">
          Signed-up accounts only; the team is never counted. Time is counted by the browser: seconds pass only while the tab is in view and the account has clicked, typed, touched or scrolled in the last minute,
          so a tab left open earns nothing. Older visits are worked out from the gaps between what the account did, and a pause over {{ capMinutes }} minutes counts as {{ capMinutes }}.
        </p>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { ApiError } from '@/api/client'
import UsageLists from './UsageLists.vue'
import { areaLabel, count, duration } from '@/components/admin/stats/statsFormat'

// An expandable summary of what the people who signed up use most and where their time goes, over the range chosen at the top of the page.
// It loads the first time it is opened (and again when the range changes while it is open), so the page itself does not wait for it.
const props = defineProps({ days: { type: Number, default: 30 } })

const capMinutes = 5 // utils/accountUsage.js (TIME_CAP_MS)

const open = ref(false)
const data = ref(null)
const error = ref('')
let ticket = 0

async function load() {
  const mine = ++ticket
  error.value = ''
  try {
    const result = await statsApi.accountUsage(props.days)
    if (mine === ticket) data.value = result
  } catch (err) {
    if (mine === ticket) error.value = err instanceof ApiError ? err.message : 'Could not load this.'
  }
}

function toggle() {
  open.value = !open.value
  if (open.value && !data.value) load()
}

watch(
  () => props.days,
  () => {
    data.value = null
    if (open.value) load()
  },
)

const totalMs = computed(() => (data.value?.areas || []).reduce((s, a) => s + a.ms, 0))
const headline = computed(() => {
  const top = (data.value?.areas || []).find((a) => a.ms > 0)
  return top ? `Most time: ${areaLabel(top.key)}` : ''
})
</script>
