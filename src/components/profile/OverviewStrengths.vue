<template>
  <section class="pov-sec" aria-labelledby="pov-str-h">
    <h2 id="pov-str-h" class="sec-title">Where they shine</h2>
    <ol class="pov-str" aria-label="Top skills by XP">
      <li v-for="s in strengths" :key="s.skill">
        <button type="button" class="pov-str-row" :class="{ 'is-99': s.level >= 99 }" :aria-label="`${s.skill}, level ${s.level}, ${s.xpText} XP. Open quick planner`" @click="$emit('skill', s.skill)">
          <img :src="skillIconSrc(s.skill)" alt="" width="26" height="26" />
          <span class="pov-str-main">
            <span class="pov-str-top">
              <b class="pov-str-name">{{ s.skill }}</b>
              <span class="pov-str-lvl">{{ s.level }}</span>
              <span v-if="s.gain > 0" class="pov-str-gain">+{{ formatXp(s.gain) }} this week</span>
              <span class="pov-str-xp">{{ s.xpText }} XP</span>
            </span>
            <span class="pov-str-bar" aria-hidden="true"><i :style="{ width: `${s.pct}%` }" /></span>
          </span>
        </button>
      </li>
    </ol>
    <p class="pov-hint">Ranked by XP, with each bar showing the way to level 99. Tap a skill to plan its next level.</p>

    <button class="btn-text pov-more" type="button" :aria-expanded="all" @click="all = !all">{{ all ? 'Hide the other skills' : `Show all ${total} skills` }}</button>
    <OverviewSkillBoard v-if="all" bare :snapshot="snapshot" :days="days" @skill="(s) => $emit('skill', s)" />
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import OverviewSkillBoard from '@/components/profile/OverviewSkillBoard.vue'
import { formatXp, skillIconSrc, SKILL_NAMES } from '@/utils/osrsSkills'

// A player's strongest skills, as bars ranked by XP, with what each gained this week. The full 24-skill board opens under it.
defineEmits(['skill'])
const props = defineProps({
  snapshot: { type: Object, required: true },
  days: { type: Array, default: () => [] },
  count: { type: Number, default: 6 },
})
const all = ref(false)
const total = SKILL_NAMES.filter((n) => n !== 'Overall').length

const weekGain = computed(() => {
  const sums = {}
  for (const d of props.days) for (const s of d.skills || []) sums[s.skill] = (sums[s.skill] || 0) + s.xp
  return sums
})
const strengths = computed(() => {
  const list = SKILL_NAMES.filter((n) => n !== 'Overall' && props.snapshot.skills?.[n])
    .map((skill) => ({ skill, ...props.snapshot.skills[skill] }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, props.count)
  // The bar is how far the level has come toward 99 (a skill with a hundred times the XP does not flatten the others).
  return list.map((s) => ({ ...s, pct: Math.min(Math.max((s.level / 99) * 100, 2), 100), xpText: formatXp(s.xp), gain: weekGain.value[s.skill] || 0 }))
})
</script>
