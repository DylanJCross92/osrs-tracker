<template>
  <div class="apr" :class="`is-${view.tone}`">
    <div class="apr-head">
      <span class="apr-state"><i aria-hidden="true" />{{ view.title }}</span>
      <span class="apr-sub">{{ view.sub }}</span>
      <RouterLink class="apr-link" :to="view.to">{{ view.link }} <span aria-hidden="true">→</span></RouterLink>
    </div>
    <ul v-if="updates.length" class="apr-updates" aria-label="Recent updates from RuneLite">
      <li v-for="(u, i) in updates" :key="i">
        <span class="apr-kind" :class="`k-${u.kind}`">{{ u.label }}</span>
        <span class="apr-text">{{ u.text }}</span>
        <time :datetime="u.at">{{ u.ago }}</time>
      </li>
    </ul>
  </div>
</template>

<script setup>
import '@/assets/css/account-profile-runelite.css'
import { computed } from 'vue'
import { characterFor, historyLines, syncedAgo } from '@/utils/runeliteSync'

// What the RuneLite plugin has done for one profile: whether it is connected, when it last synced, and the last few things it brought.
const props = defineProps({
  name: { type: String, required: true },
  status: { type: Object, required: true },
})

const MAX_UPDATES = 3

const character = computed(() => characterFor(props.status.characters, props.name))
const view = computed(() => {
  const c = character.value
  const tab = { name: 'account', query: { tab: 'runelite' } }
  if (!c) return { tone: 'off', title: 'RuneLite not connected', sub: props.status.key ? 'Log in on this player with the plugin on and it connects by itself.' : '', link: props.status.key ? 'How it works' : 'Connect', to: tab }
  const to = { name: 'account', query: { tab: 'runelite', character: c.id } }
  const ago = syncedAgo(c.syncedAt)
  if (!props.status.key) return { tone: 'off', title: 'RuneLite disconnected', sub: `Last synced ${ago.toLowerCase()}`, link: 'Reconnect', to }
  return { tone: 'on', title: 'RuneLite connected', sub: `Synced ${ago.toLowerCase()}`, link: 'Sync details', to }
})
const updates = computed(() =>
  (character.value?.history || [])
    .filter((e) => !e.same)
    .flatMap((e) => historyLines(e).map((line) => ({ ...line, at: e.at, ago: syncedAgo(e.at) })))
    .slice(0, MAX_UPDATES),
)
</script>
