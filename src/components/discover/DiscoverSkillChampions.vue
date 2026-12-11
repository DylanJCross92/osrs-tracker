<template>
  <section id="skill-champions" class="dsc-sec" aria-labelledby="dsc-skills-h">
    <div class="dsc-sec-head"><h2 id="dsc-skills-h">Skill champions</h2></div>
    <p class="dsc-about">{{ SKILL_NAMES.length }} more ways onto this page: be the best at one skill {{ periodOf(period).word }}.</p>

    <div v-if="loading" class="dsc-crowns dsc-sk" aria-busy="true" aria-label="Loading the skill champions">
      <div v-for="i in 8" :key="i" class="dsc-crown" />
    </div>
    <template v-else>
      <div class="dsc-crowns">
        <div v-for="row in shown" :key="row.skill" class="dsc-crown">
          <img :src="skillIconSrc(row.skill)" alt="" width="20" height="20" />
          <span class="dsc-crown-who">
            <RouterLink v-if="row.p" class="dsc-cover" :to="{ name: 'playerDetail', params: { username: row.p.username } }" @click="visit">{{ row.p.displayName }}</RouterLink>
            <span v-else>Open</span>
            <small>{{ row.skill }}</small>
          </span>
          <span class="dsc-up">{{ row.p ? `+${formatXp(row.xp)}` : 'Be first' }}</span>
        </div>
      </div>
      <button type="button" class="dsc-foot" :aria-expanded="all" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${SKILL_NAMES.length} skills` }}</button>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { periodOf } from '@/utils/discoverBoard'
import { SKILL_NAMES, formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

const props = defineProps({
  // { day: [[skill, playerId, xp]], week, month }, biggest first.
  champions: { type: Object, default: null },
  players: { type: Array, default: () => [] },
  period: { type: String, default: 'day' },
  loading: { type: Boolean, default: false },
})
const FIRST = 8
const all = ref(false)
const rows = computed(() => {
  const byId = new Map(props.players.map((p) => [p.id, p]))
  const held = (props.champions?.[props.period] || []).map(([skill, id, xp]) => ({ skill, xp, p: byId.get(id) })).filter((r) => r.p)
  const taken = new Set(held.map((r) => r.skill))
  return [...held, ...SKILL_NAMES.filter((s) => !taken.has(s)).map((skill) => ({ skill, xp: 0, p: null }))]
})
const shown = computed(() => (all.value ? rows.value : rows.value.slice(0, FIRST)))
const visit = () => track('discover_profile_visit', { section: 'skill_champions' })
</script>
