<template><slot /></template>

<script setup>
import { computed, inject, provide } from 'vue'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'

// Wraps requirement lists so they are read at the level a step of the plan starts at (the level the plan has got the skill to by then), not the level
// the player has today: the list says what the step needs, not what the account lacks right now.
const props = defineProps({ skill: { type: String, required: true }, level: { type: Number, default: 1 } })
const outer = inject(plannerRequirementContext, null)
provide(plannerRequirementContext, computed(() => ({ ...(outer?.value || {}), levels: { ...(outer?.value?.levels || {}), [props.skill]: props.level } })))
</script>
