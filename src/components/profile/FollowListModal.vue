<template>
  <div class="modal-overlay qp-overlay" @click.self="$emit('close')">
    <div class="modal-card fl-modal" role="dialog" aria-modal="true" aria-labelledby="fl-h">
      <div class="dr-head">
        <div>
          <small>{{ displayName }}</small>
          <h2 id="fl-h">{{ kind === 'followers' ? 'Followers' : 'Following' }}<span v-if="data" class="fl-count">{{ fmt(data.total) }}</span></h2>
        </div>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
      <p v-else-if="!data" class="fl-note">Loading…</p>
      <template v-else>
        <ul v-if="data.players.length" class="fl-list">
          <li v-for="p in data.players" :key="characterKey(p)">
            <RouterLink class="fl-row" :to="profileLocation(p)" @click="$emit('close')">
              <span class="adm-av" aria-hidden="true"><PlayerAvatar :name="p.username" /></span>
              <span class="adm-main">
                <b><span class="adm-name">{{ p.displayName }}</span><PlayerBadge :label="p.badge" :claimed="p.claimed" /><RelationMark :name="p.username" /><HardcoreTag v-if="p.mode === 'hardcore'" short /></b>
                <small v-if="p.overallLevel">Total level {{ fmt(p.overallLevel) }}</small>
              </span>
              <span class="fl-go" aria-hidden="true">›</span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="more" class="fl-note">And {{ fmt(more) }} more.</p>
        <p v-if="data.unnamed" class="fl-note">{{ unnamedText }}</p>
        <p v-if="!data.total" class="fl-note">{{ kind === 'followers' ? 'No followers yet.' : 'Not following anyone yet.' }}</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import RelationMark from '@/components/RelationMark.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import { playersApi } from '@/api/players'
import { characterKey, profileLocation } from '@/utils/characters'
import { track } from '@/utils/analytics'

const props = defineProps({
  playerId: { type: [Number, String], required: true },
  displayName: { type: String, required: true },
  // 'followers' or 'following'
  kind: { type: String, required: true },
})
const emit = defineEmits(['close'])

const data = ref(null)
const error = ref('')
const fmt = (n) => Number(n).toLocaleString('en-US')
// Named players beyond what one list holds.
const more = computed(() => (data.value ? Math.max(data.value.total - data.value.unnamed - data.value.players.length, 0) : 0))
// A follower is shown as the player their account has claimed, so one without a claim has no name to show.
const unnamedText = computed(() => {
  const n = data.value?.unnamed || 0
  const also = data.value?.players.length ? 'more ' : ''
  return n === 1 ? `1 ${also}follower hasn't claimed a player, so there is no name to show.` : `${fmt(n)} ${also}followers haven't claimed a player, so there are no names to show.`
})

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  track('follow_list_open', { kind: props.kind })
  try {
    data.value = await playersApi.followList(props.playerId, props.kind)
  } catch {
    error.value = 'Could not load this list.'
  }
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
