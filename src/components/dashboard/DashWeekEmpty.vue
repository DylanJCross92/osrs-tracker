<template>
  <section class="card ov-week ov-week-empty" aria-labelledby="dwe-h">
    <header class="ov-week-head">
      <div>
        <h2 id="dwe-h" class="sec-title">This week</h2>
        <p class="ov-sub">Your week fills in as you play.</p>
      </div>
    </header>

    <div class="ov-week-body">
      <!-- The week as it will look: seven days waiting for XP, today lit -->
      <div class="ov-bars ov-ghost" aria-hidden="true">
        <div v-for="d in days" :key="d.key" class="ov-bar" :class="{ 'is-today': d.today }">
          <span class="ov-bar-xp">-</span>
          <span class="ov-bar-track"><i :style="{ height: `${d.ghost}%` }" /></span>
          <span class="ov-bar-day">{{ d.today ? 'Today' : d.label }}</span>
        </div>
      </div>

      <div class="ov-empty-msg">
        <span class="ov-empty-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
        </span>
        <b>Nothing tracked this week yet</b>
        <p>Play a session and pull your stats. Your bars, streak and records start filling in on their own.</p>
        <div class="ov-empty-actions">
          <button type="button" class="btn btn-primary" :disabled="refreshing" @click="$emit('refresh')">{{ refreshing ? 'Syncing…' : 'Pull my latest stats' }}</button>
          <RouterLink class="btn btn-ghost" :to="{ name: 'plannerNew' }">Plan your next goal</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { recentGameDays } from '@/utils/gameDay'

// What the dashboard shows in place of the week before there is a week to show (a player with fewer than two checks, or one who has not played):
// the same seven days, empty, with today lit, and what to do next.
defineProps({ refreshing: { type: Boolean, default: false } })
defineEmits(['refresh'])

const GHOST = [38, 62, 28, 74, 46, 58, 34]
const days = computed(() => recentGameDays(7).map((d, i, all) => ({ ...d, today: i === all.length - 1, ghost: GHOST[i] })))
</script>
