<template>
  <!-- How yesterday ended: the biggest fire and who kept it, with the top three ready to paste into Discord -->
  <section class="cf-yday" aria-label="Yesterday">
    <div class="cf-yday-head">
      <h2>Yesterday</h2>
      <CopyButton class="btn btn-ghost cf-recap" :action="copy" title="Copies yesterday’s top fires and their Firekeepers"><ShareIcon name="link" />Copy recap</CopyButton>
    </div>
    <p>
      <button type="button" class="cf-link" @click="$emit('choose', top.skill)"><img :src="skillIconSrc(top.skill)" alt="" width="16" height="16" />{{ top.skill }}</button>
      burned biggest<template v-if="top.keeper">, kept by <RouterLink :to="{ name: 'playerDetail', params: { username: top.keeper.username } }">{{ top.keeper.displayName }}</RouterLink></template>
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { campfireRecap } from '@/utils/campfireRecap'
import { skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  // { day, fires: [{ skill, xp, count, keeper }] }, the biggest first.
  yesterday: { type: Object, required: true },
})
defineEmits(['choose'])
const { showToast } = useToast()
const top = computed(() => props.yesterday.fires[0])

async function copy() {
  track('campfire_share', { method: 'copy_recap', skill: top.value.skill, item: 'yesterday' })
  try {
    await navigator.clipboard.writeText(campfireRecap(props.yesterday, `${window.location.origin}/campfires?from=share`))
    showToast('Recap copied!')
    return true
  } catch {
    showToast('Could not copy the recap.')
    return false
  }
}
</script>
