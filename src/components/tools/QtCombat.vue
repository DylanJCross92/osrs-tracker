<template>
  <div class="qtc">
    <!-- The answer first, so it shows without scrolling; it follows the levels below as they change -->
    <section v-if="!problem" class="qt-sec qt-sec-first">
      <header class="qt-sec-head"><h3>Combat level</h3></header>
      <div class="qt-result" role="status">
        <p class="qt-big">Combat level <b>{{ result.level }}</b> <small>{{ styleName }}</small></p>
        <template v-if="result.next">
          <p class="qt-sub">Level {{ result.next }} is any one of these away:</p>
          <ul class="qt-next" aria-label="Ways to reach the next combat level">
            <li v-for="o in result.options" :key="o.skill"><img :src="skillIconSrc(o.skill)" alt="" width="16" height="16" /><b>+{{ o.add }}</b> {{ o.skill }}</li>
          </ul>
        </template>
        <p v-else class="qt-sub">That is the highest combat level.</p>
      </div>
    </section>
    <!-- The player whose levels are used: the one chosen on the quest tracker, else your own. Type a name to use someone else. -->
    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Player</h3></header>
      <QtPlayerBox mode="select" hint="Press Enter to use a player's levels. A name we do not track yet is added." />
    </section>

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Levels</h3></header>
      <div class="qt-skills">
        <label v-for="s in COMBAT_SKILLS" :key="s" class="qt-skill">
          <img :src="skillIconSrc(s)" alt="" width="18" height="18" />
          <span>{{ s }}</span>
          <input v-model="m[s]" class="qt-input qt-num" type="text" inputmode="numeric" maxlength="2" :placeholder="String(COMBAT_DEFAULTS[s])" autocomplete="off" :aria-label="`${s} level`" @input="m[s] = m[s].replace(/\D/g, '').slice(0, 2)" />
        </label>
      </div>
      <p v-if="problem" class="qt-hint is-bad" role="status">{{ problem }}</p>
      <p v-if="player" class="qt-sub">
        Levels from {{ player.displayName }}. Change any box to try a what-if.
        <button v-if="edited" type="button" class="qt-text-btn" @click="useLevels">Use {{ player.displayName }}'s levels again</button>
      </p>
      <button v-else type="button" class="qt-text-btn" @click="reset">Clear the levels</button>
    </section>

  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import QtPlayerBox from './QtPlayerBox.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { skillIconSrc } from '@/utils/osrsSkills'
import { COMBAT_DEFAULTS, COMBAT_SKILLS, combatStyle, nextCombat } from '@/utils/quickTools'

// The combat level from the seven combat skills, and how far the next level is. The boxes fill in from the player selected for the panel (the
// one on the quest tracker, else your own), or you can type levels yourself. Boxes left empty count as a new account's levels.
const m = QT_COMBAT_MEMORY
const { player, levels: playerLevels } = useTrackerPlayer()

const levels = computed(() => {
  const out = {}
  for (const s of COMBAT_SKILLS) out[s] = m[s] === '' ? COMBAT_DEFAULTS[s] : Number(m[s])
  return out
})
const problem = computed(() => {
  for (const s of COMBAT_SKILLS) {
    const v = levels.value[s]
    if (!Number.isFinite(v) || v < 1 || v > 99) return `${s} is a level from 1 to 99.`
  }
  if (levels.value.Hitpoints < 10) return 'Hitpoints start at 10.'
  return ''
})
const result = computed(() => (problem.value ? { level: 0, next: null, options: [] } : nextCombat(levels.value)))
const styleName = computed(() => (problem.value ? '' : { melee: 'melee', ranged: 'ranged', magic: 'magic' }[combatStyle(levels.value)]))

// The player's own levels go into the boxes whenever a player is loaded or changed.
const fromPlayer = (s) => String(playerLevels.value?.[s] ?? COMBAT_DEFAULTS[s])
function useLevels() {
  if (!playerLevels.value) return
  for (const s of COMBAT_SKILLS) m[s] = fromPlayer(s)
}
watch(playerLevels, useLevels, { immediate: true })
const edited = computed(() => !!playerLevels.value && COMBAT_SKILLS.some((s) => (m[s] === '' ? String(COMBAT_DEFAULTS[s]) : m[s]) !== fromPlayer(s)))

function reset() {
  for (const s of COMBAT_SKILLS) m[s] = ''
}
</script>

<script>
import { reactive as qtReactive } from 'vue'
// What was typed, kept while the site is open.
const QT_COMBAT_MEMORY = qtReactive({ Attack: '', Strength: '', Defence: '', Hitpoints: '', Ranged: '', Prayer: '', Magic: '' })
</script>
