<template>
  <section v-if="methods.length" class="prq-skill">
    <h3><img :src="skillIconSrc(skill)" alt="" width="20" height="20" />{{ skill }}</h3>
    <div v-for="a in methods" :key="a.method.id" class="goal-req-method" :class="`is-${a.state}`">
      <div class="goal-req-head">
        <b>{{ a.method.name }}</b>
        <span class="goal-req-state">{{ STATE_TEXT[a.state] }}</span>
      </div>
      <RequirementList :items="a.items" :method-name="a.method.name" />
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import RequirementList from '@/components/planner/RequirementList.vue'
import { useRouteRequirements } from '@/composables/useRouteRequirements'
import { skillIconSrc } from '@/utils/osrsSkills'

// One skill's route: the methods it uses that need something, each with what is missing (the planner's own requirement context is injected, as in the skill editor).
const props = defineProps({ skill: { type: String, required: true }, plan: { type: Object, required: true } })
const STATE_TEXT = { blocked: 'Requirement missing', unconfirmed: 'Needs confirming', planned: 'Your plan covers it', available: 'Requirements met' }
const { routeMethods } = useRouteRequirements(computed(() => props.plan))
// What is missing first
const ORDER = { blocked: 0, unconfirmed: 1, planned: 2, available: 3 }
const methods = computed(() => [...routeMethods.value].sort((a, b) => ORDER[a.state] - ORDER[b.state]))
</script>
