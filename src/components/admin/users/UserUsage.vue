<template>
  <div class="uu-one">
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.people" class="st-empty">Nothing recorded for this account in the last {{ days }} days.</p>
    <template v-else>
      <p class="uu-facts">
        <b>{{ duration(totalMs) }}</b> on the site over <b>{{ count(data.visits, 'visit') }}</b> in the last {{ days }} days<template v-if="topArea">, most of it in <b>{{ areaLabel(topArea.key) }}</b></template>.
        <button type="button" class="uu-steps" @click="emit('go')">See every step →</button>
      </p>
      <UsageLists :data="data" :id="`uu-${account}`" :show-people="false" />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { ApiError } from '@/api/client'
import { statsApi } from '@/api/stats'
import UsageLists from './UsageLists.vue'
import { areaLabel, count, duration } from '@/components/admin/stats/statsFormat'

// One account's use of the site over the chosen range, opened from its row: the time, the parts it used and the features it pressed.
const props = defineProps({ account: { type: Number, required: true }, days: { type: Number, required: true } })
const emit = defineEmits(['go'])

const data = ref(null)
const error = ref('')
let ticket = 0
async function load() {
  const mine = ++ticket
  data.value = null
  error.value = ''
  try {
    const result = await statsApi.accountUsage(props.days, props.account)
    if (mine === ticket) data.value = result
  } catch (err) {
    if (mine === ticket) error.value = err instanceof ApiError ? err.message : 'Could not load this.'
  }
}
onMounted(load)
watch(() => props.days, load)

const totalMs = computed(() => (data.value?.areas || []).reduce((s, a) => s + a.ms, 0))
const topArea = computed(() => (data.value?.areas || []).find((a) => a.ms > 0))
</script>
