<template>
  <!-- In winter an uploaded picture is drawn inside an SVG, so snow can rest on it as it does on the generated ones. -->
  <svg v-if="custom && snowing" :data-player="name || null" class="pavatar pavatar-photo" :class="{ 'pavatar-off': off }" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <image :href="custom" width="100" height="100" preserveAspectRatio="xMidYMid slice" />
    <SnowCap />
  </svg>
  <img v-else-if="custom" :data-player="name || null" class="pavatar pavatar-photo" :class="{ 'pavatar-off': off }" :src="custom" alt="" draggable="false" />
  <svg v-else :data-player="name || null" class="pavatar" :class="{ 'pavatar-off': off }" viewBox="0 0 7 7" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" :style="{ background: `linear-gradient(145deg, ${art.palette.bg1}, ${art.palette.bg2})` }" aria-hidden="true" focusable="false">
    <rect v-for="c in art.cells" :key="`${c.x}-${c.y}`" :x="c.x" :y="c.y" width="1" height="1" :fill="art.palette.fg" :opacity="c.o" />
    <SnowCap v-if="snowing" transform="scale(0.07)" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import SnowCap from '@/components/winter/SnowCap.vue'
import { useWinter } from '@/composables/useWinter'
import { avatarFor } from '@/utils/avatar'
import { usePlayersStore } from '@/stores/players'
import { useAvatarsStore } from '@/stores/avatars'
import { profilePageApi } from '@/api/profilePage'
import { useOffHiscores } from '@/composables/useOffHiscores'

// Fills whatever frame it is placed in (the frame supplies the size, border and rounding). A profile whose owner
// uploaded a picture shows that instead of the generated one, for every visitor on every page.
const props = defineProps({ name: { type: String, default: '' } })
const { snowing } = useWinter()
const store = usePlayersStore()
const avatars = useAvatarsStore()
avatars.ensureLoaded()
// A name the hiscores have not had for days is greyed, wherever the picture is shown.
const { daysOff } = useOffHiscores()
const off = computed(() => daysOff(props.name) > 0)
const art = computed(() => avatarFor(props.name))
const custom = computed(() => {
  const name = String(props.name)
  const key = name.toLowerCase()
  // The picture list covers everyone; the player list (when a page has it) is fresher right after an upload.
  const p = store.players.find((x) => x.username.toLowerCase() === key)
  const version = (p && p.avatarV) || avatars.versions[key]
  return version ? profilePageApi.avatarUrl(p?.username || name, version) : ''
})
</script>
