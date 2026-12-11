<template>
  <!-- On a profile: the fires this player kept yesterday, theirs until the day now going ends. Pressing it lists them, each linking to its fire. -->
  <!-- Its own name: the campfire page has a boxed "cf-keeper" row, whose styles must not land here. -->
  <span v-if="fires.length" ref="root" class="cf-kept">
    <button class="cf-keeper-mark" type="button" :aria-expanded="open" aria-haspopup="true" @click="toggle">
      <CampFire :size="22" />
      <img v-if="fires.length === 1" :src="skillIconSrc(fires[0].skill)" alt="" width="18" height="18" />
      <b>{{ fires.length === 1 ? `${fires[0].skill} Firekeeper` : `Firekeeper of ${fires.length} fires` }}</b>
    </button>
    <!-- Outside the page's layers, so nothing on the profile can paint over it -->
    <Teleport to="body">
    <div v-if="open" ref="pop" class="cf-keeper-pop" role="dialog" aria-label="Fires kept yesterday" :style="place">
      <p>Put the most XP on {{ fires.length === 1 ? 'this fire' : 'these fires' }} yesterday. Theirs until 6 AM Eastern.</p>
      <ul>
        <li v-for="f in fires" :key="f.skill">
          <RouterLink :to="{ name: 'campfires', params: { skill: f.skill.toLowerCase() } }" @click="open = false">
            <img :src="skillIconSrc(f.skill)" alt="" width="18" height="18" />{{ f.skill }} fire<em>+{{ formatXp(f.gain) }}</em>
          </RouterLink>
        </li>
      </ul>
    </div>
    </Teleport>
  </span>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { campfiresApi } from '@/api/campfires'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({ username: { type: String, required: true } })
const fires = ref([])
const open = ref(false)
const root = ref(null)
const pop = ref(null)
const place = ref({})

function toggle() {
  if (!open.value) {
    const r = root.value.getBoundingClientRect()
    // Under the mark, kept inside the window
    place.value = { top: `${Math.round(r.bottom + 8)}px`, left: `${Math.round(Math.max(12, Math.min(r.left, window.innerWidth - 312)))}px` }
  }
  open.value = !open.value
}
const close = () => (open.value = false)
const away = (e) => {
  if (open.value && !root.value?.contains(e.target) && !pop.value?.contains(e.target)) open.value = false
}
const esc = (e) => {
  if (e.key === 'Escape' && open.value) {
    open.value = false
    e.stopPropagation()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', away)
  document.addEventListener('keydown', esc, true)
  window.addEventListener('scroll', close, true)
  window.addEventListener('resize', close)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', away)
  document.removeEventListener('keydown', esc, true)
  window.removeEventListener('scroll', close, true)
  window.removeEventListener('resize', close)
})

watch(
  () => props.username,
  async (name) => {
    fires.value = []
    open.value = false
    try {
      const res = await campfiresApi.kept(name)
      if (name === props.username) fires.value = res?.fires || []
    } catch {
      /* the profile reads fine without the mark */
    }
  },
  { immediate: true },
)
</script>
