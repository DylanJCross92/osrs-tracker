<template>
  <div class="qtc">
    <!-- The answer first; the levels sit right under it, and the player is a small row at the bottom -->
    <section class="qt-sec qt-sec-first">
      <header class="qt-sec-head"><h3>Combat level</h3></header>
      <!-- Always here, at one height, so typing a level (even half a number) never moves the boxes below it -->
      <div class="qt-result qt-result-fixed" role="status">
        <template v-if="problem">
          <p class="qt-big">Combat level <b>-</b></p>
          <p class="qt-hint is-bad">{{ problem }}</p>
        </template>
        <template v-else>
          <p class="qt-big">Combat level <b>{{ result.level }}</b> <small>{{ styleName }}</small></p>
          <p v-if="result.next" class="qt-sub">Level {{ result.next }} is any one of these away:</p>
          <ul v-if="result.next" class="qt-next" aria-label="Ways to reach the next combat level">
            <li v-for="o in result.options" :key="o.skill"><img :src="skillIconSrc(o.skill)" alt="" width="16" height="16" /><b>+{{ o.add }}</b> {{ o.skill }}</li>
          </ul>
          <p v-else class="qt-sub">That is the highest combat level.</p>
        </template>
      </div>
    </section>

    <section class="qt-sec">
      <header class="qt-sec-head">
        <h3>Levels</h3>
        <button v-if="!player" type="button" class="qt-text-btn" @click="reset">Clear</button>
      </header>
      <div class="qt-skills">
        <label v-for="s in COMBAT_SKILLS" :key="s" class="qt-skill">
          <img :src="skillIconSrc(s)" alt="" width="18" height="18" />
          <span>{{ s }}</span>
          <input v-model="m[s]" class="qt-input qt-num" type="text" inputmode="numeric" maxlength="2" :placeholder="String(COMBAT_DEFAULTS[s])" autocomplete="off" :aria-label="`${s} level`" @input="m[s] = m[s].replace(/\D/g, '').slice(0, 2)" />
        </label>
      </div>
    </section>

    <!-- The player whose levels are used: the account's claimed player, else the one chosen on the quest tracker or your own. -->
    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Player</h3></header>
      <div v-if="player" class="qtc-who">
        <span class="qtc-av"><PlayerAvatar :name="player.displayName" /></span>
        <span class="qtc-who-text">
          <b>{{ player.displayName }}</b>
          <small>{{ edited ? 'You changed a level.' : 'Their levels. Edit a box to try a what-if.' }}</small>
        </span>
        <button v-if="edited" type="button" class="qt-text-btn" @click="useLevels">Reset</button>
        <button type="button" class="qt-text-btn" @click="changePlayer">Change</button>
      </div>
      <QtPlayerBox v-else mode="select" placeholder="Add a player to use their levels" compact />
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/tools-qt-combat.css'
import { computed, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import QtPlayerBox from './QtPlayerBox.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { skillIconSrc } from '@/utils/osrsSkills'
import { COMBAT_DEFAULTS, COMBAT_SKILLS, combatStyle, nextCombat } from '@/utils/quickTools'

// The combat level from the seven combat skills, and how far the next level is. The boxes fill in from the player selected for the panel (the
// signed-in account's claimed player, else the one on the quest tracker or your own), or you can type levels yourself. Boxes left empty count as a new account's levels.
const m = QT_COMBAT_MEMORY
const { player, levels: playerLevels, clear } = useTrackerPlayer()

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

// "Change" goes back to the search box, so another player can be added.
function changePlayer() {
  clear()
}
function reset() {
  for (const s of COMBAT_SKILLS) m[s] = ''
}
</script>

<script>
import { reactive as qtReactive } from 'vue'
// What was typed, kept while the site is open.
const QT_COMBAT_MEMORY = qtReactive({ Attack: '', Strength: '', Defence: '', Hitpoints: '', Ranged: '', Prayer: '', Magic: '' })
</script>
