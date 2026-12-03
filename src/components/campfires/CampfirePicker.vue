<template>
  <!-- The way to any fire: your own ones for today in one tap, and every skill behind "All skills" -->
  <div class="cf-find" @keydown.esc="panel = ''">
    <div class="cf-find-row">
      <div class="cf-mine">
        <span class="cf-mine-h">Your fires</span>
        <template v-if="own.length">
          <button v-for="o in shown" :key="o.skill" type="button" class="cf-chip" :class="{ on: o.skill === selected }" :aria-pressed="o.skill === selected" @click="pick(o.skill)">
            <img class="cf-ic" :src="skillIconSrc(o.skill)" alt="" width="18" height="18" />{{ o.skill }} <em>+{{ formatXp(o.gain) }}</em>
          </button>
          <button v-if="own.length > shown.length || more" type="button" class="cf-link cf-more" :aria-expanded="more" @click="more = !more">{{ more ? 'Fewer' : `+${own.length - shown.length} more` }}</button>
        </template>
        <span v-else-if="me" class="cf-mine-none">None yet today. Your XP shows after you log out.</span>
        <button v-else type="button" class="cf-link" :aria-expanded="panel === 'name'" @click="flip('name')">Add your name</button>
      </div>
      <button type="button" class="cf-all" :aria-expanded="panel === 'all'" aria-controls="cf-skills" @click="flip('all')">
        All skills
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
    </div>

    <CampfireNameBox v-if="panel === 'name' && !me" />

    <div v-if="panel === 'all'" id="cf-skills" class="cf-skills" role="group" aria-label="Every skill’s fire">
      <button v-for="t in tiles" :key="t.skill" type="button" class="cf-skill" :class="{ on: t.skill === selected, 'is-out': !t.xp, 'is-mine': t.mine }" :aria-pressed="t.skill === selected" @click="pick(t.skill)">
        <img class="cf-ic" :src="skillIconSrc(t.skill)" alt="" width="26" height="26" />
        <b>{{ t.skill }}</b>
        <small>{{ t.xp ? formatXp(t.xp) : 'Not lit' }}</small>
        <span v-if="t.mine" class="cf-dot" title="You are at this fire"><span class="sr-only">You are at this fire</span></span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import CampfireNameBox from '@/components/campfires/CampfireNameBox.vue'
import { SKILL_GRID_ORDER, formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  // Every fire burning today: [{ skill, xp }].
  fires: { type: Array, required: true },
  // What the viewer's player has put on them today: { skill: xp }.
  mine: { type: Object, default: () => ({}) },
  selected: { type: String, default: '' },
  me: { type: String, default: '' },
})
const emit = defineEmits(['choose'])

const panel = ref('')
const flip = (name) => (panel.value = panel.value === name ? '' : name)
watch(
  () => props.me,
  (name) => name && panel.value === 'name' && (panel.value = ''),
)
function pick(skill) {
  panel.value = ''
  emit('choose', skill)
}

const own = computed(() =>
  Object.entries(props.mine || {})
    .map(([skill, gain]) => ({ skill, gain }))
    .sort((a, b) => b.gain - a.gain),
)
// Someone who trained a bit of everything sees their biggest few, plus the one that is open, until they ask for the rest.
const SHOWN = 4
const more = ref(false)
watch(
  () => props.me,
  () => (more.value = false),
)
const shown = computed(() => {
  const list = own.value
  // Never hide just one: the button to show it would take as much room.
  if (more.value || list.length <= SHOWN + 1) return list
  return list.filter((o, i) => i < SHOWN || o.skill === props.selected)
})
// In the order of the game's own skills tab; three across on a phone, so a skill is where you would look for it.
const tiles = computed(() => {
  const lit = new Map(props.fires.map((f) => [f.skill, f.xp]))
  return SKILL_GRID_ORDER.map((skill) => ({ skill, xp: lit.get(skill) || 0, mine: Boolean(props.mine?.[skill]) }))
})
</script>
