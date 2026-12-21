<template>
  <Teleport to="body">
    <div class="modal-overlay msheet-overlay" @click.self="$emit('close')" @keydown.esc="$emit('close')">
      <div class="modal-card msheet prq" role="dialog" aria-modal="true" aria-labelledby="prq-h">
        <div class="share-modal-header">
          <h2 id="prq-h">Requirements you may be missing</h2>
          <button ref="closeBtn" class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <div class="msheet-body">
          <p class="prq-lead">These methods are in your plan, and something they need is marked as missing. Mark what you have finished and the plan counts them as ready.</p>
          <PlannerRequirementsSkill v-for="s in skills" :key="s.skill" :skill="s.skill" :plan="s.plan" />
          <p class="se-hint">
            <template v-if="loggedIn">Your answers are saved to your account and used in every plan. <RouterLink :to="{ name: 'quests' }">Open your quest tracker</RouterLink></template>
            <template v-else>Your answers are saved in this browser. <RouterLink :to="{ name: 'login', query: { next: '/quests' } }">Log in</RouterLink> to keep them on your account and use them on every device.</template>
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import PlannerRequirementsSkill from '@/components/planner/PlannerRequirementsSkill.vue'
import { useAuth } from '@/composables/useAuth'

// "Review requirements" on a plan: what each skill's route is missing, in a window over the plan instead of further down the page.
defineProps({ skills: { type: Array, required: true } })
defineEmits(['close'])
const { loggedIn } = useAuth()
const closeBtn = ref(null)
onMounted(() => closeBtn.value?.focus())
</script>
