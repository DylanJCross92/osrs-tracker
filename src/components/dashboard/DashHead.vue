<template>
  <header class="dh" aria-label="Your profile">
    <div class="dh-who">
      <div v-if="current" class="dh-avatar-wrap">
        <RouterLink class="dh-avatar" :to="profileRoute" :aria-label="`Open ${current.displayName}'s profile`"><PlayerAvatar :name="current.username" /></RouterLink>
        <CombatBadge :skills="player?.latest?.skills" />
      </div>
      <div class="dh-text">
        <p class="dh-eyebrow">
          <span>Welcome back</span>
          <span v-if="player?.latest" class="dh-fresh">
            <i class="dh-dot" :class="{ 'is-stale': stale }" aria-hidden="true" />
            <span class="dh-updated">{{ refreshing ? 'Syncing…' : synced ? 'Up to date' : `Updated ${formatRelative(player.latest.capturedAt)}` }}</span>
            <button class="dh-refresh" :class="{ 'is-busy': refreshing, 'is-done': synced }" type="button" :disabled="refreshing" :title="refreshing ? 'Syncing…' : 'Refresh from the OSRS hiscores'" :aria-label="refreshing ? 'Syncing' : 'Refresh now'" @click="$emit('refresh')">
              <svg v-if="synced" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
              <svg v-else class="dh-refresh-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
            </button>
          </span>
        </p>
        <h1>
          <RouterLink v-if="current" class="dh-name" :to="profileRoute">{{ current.displayName }}</RouterLink>
          <template v-else>Your dashboard</template>
        </h1>
        <div v-if="current" class="dh-line">
          <ul v-if="player?.latest" class="dh-stats" aria-label="Overall stats">
            <li><OverallLevel :level="player.latest.overallLevel" /></li>
            <li><b>{{ formatXp(player.latest.overallXp) }}</b> XP</li>
          </ul>
          <slot name="after-stats" />
        </div>
        <p v-else class="dh-stats-note">Your week, goals and plans in one place.</p>
      </div>
    </div>

    <div class="dh-actions">
      <!-- More than one profile on the account: the one in view is open with its name, the others are just their faces -->
      <div v-if="choices.length > 1" class="dh-switch" role="group" aria-label="Which profile">
        <button
          v-for="c in choices"
          :key="c.username"
          type="button"
          class="dh-sw"
          :class="{ on: current?.username === c.username }"
          :aria-pressed="current?.username === c.username"
          :aria-label="c.displayName"
          :title="c.displayName"
          @click="$emit('pick', c.username)"
        >
          <span class="dh-sw-av"><PlayerAvatar :name="c.username" /></span>
          <span class="dh-sw-name">{{ c.displayName }}</span>
        </button>
      </div>
      <button v-if="!hasProfiles && me" class="btn-text dh-notme" type="button" title="Forget this player in this browser" @click="$emit('not-me')">Not you?</button>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import CombatBadge from '@/components/CombatBadge.vue'
import OverallLevel from '@/components/OverallLevel.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { formatXp } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'

// The top of the signed-in dashboard: whose it is (picture, name, overall level and XP, and how fresh the numbers are), the way to switch between the
// account's profiles, and the button that pulls the latest hiscores. `choices` are the account's profiles ([{ username, displayName }]), `current`
// the one in view, `player` its tracked stats (or null when it is not tracked yet).
const props = defineProps({
  current: { type: Object, default: null },
  player: { type: Object, default: null },
  choices: { type: Array, default: () => [] },
  hasProfiles: { type: Boolean, default: false },
  me: { type: Boolean, default: false },
  refreshing: { type: Boolean, default: false },
  synced: { type: Boolean, default: false },
})
defineEmits(['pick', 'refresh', 'not-me'])

const profileRoute = computed(() => ({ name: 'playerDetail', params: { username: props.current?.username || '' } }))
// The numbers are from the hourly check; older than three hours means it has not been keeping up.
const stale = computed(() => {
  const at = props.player?.latest?.capturedAt
  return at ? Date.now() - new Date(at).getTime() > 3 * 3_600_000 : false
})
</script>
