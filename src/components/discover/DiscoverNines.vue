<!-- The newest 99s, each shown as the cape that was earned: untrimmed for a first 99, trimmed once there are more, as in the game. -->
<template>
  <section id="fresh-99s" class="dsc-sec" aria-labelledby="dsc-nines-h">
    <div class="dsc-sec-head"><h2 id="dsc-nines-h">Fresh 99s</h2></div>
    <p v-if="list.length" class="dsc-about">Open a cape to see the road to 99.</p>
    <div v-if="loading" class="dsc-nines dsc-sk" aria-busy="true" aria-label="Loading the newest 99s">
      <div v-for="i in 8" :key="i" class="dsc-nine" />
    </div>
    <p v-else-if="!list.length" class="dsc-empty">No new 99s have been seen yet. The next one lands here.</p>
    <div v-else class="dsc-nines">
      <article v-for="p in list" :key="`${p.id}:${p.featured.skill}`" class="dsc-nine" :class="{ 'is-new': isNew(p) }">
        <span class="dsc-cape">
          <img :src="capeImage(p.featured.skill, { trimmed: !isFirst(p), detail: true })" :alt="`${isFirst(p) ? 'Untrimmed' : 'Trimmed'} ${p.featured.skill} cape`" loading="lazy" referrerpolicy="no-referrer" @error="useIcon($event, p.featured.skill)" />
          <span class="dsc-nine-av" aria-hidden="true"><PlayerAvatar :name="p.username" /></span>
        </span>
        <RouterLink class="dsc-nine-name" :to="{ name: 'playerDetail', params: { username: p.username } }" @click="visit">{{ p.displayName }}</RouterLink>
        <span class="dsc-nine-skill">{{ p.featured.skill }}</span>
        <small><template v-if="isFirst(p)">First 99 · </template>{{ when(p.featured.at) }}</small>
        <!-- Covers the whole tile; the name and the congratulate button sit above it. -->
        <button type="button" class="dsc-nine-open dsc-cover" :aria-label="`${p.displayName}'s road to 99 ${p.featured.skill}`" @click="open(p)" />
        <CheerPill compact source="fresh_99s" :player-id="p.id" :skill="p.featured.skill" type="skill_level" :value="99" :count="p.featured.cheers || 0" :about="`${p.displayName} on 99 ${p.featured.skill}`" />
      </article>
    </div>
    <Teleport to="body">
      <DiscoverJourney v-if="shown" :nine="shown" @close="shown = null" />
    </Teleport>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import CheerPill from '@/components/CheerPill.vue'
import DiscoverJourney from '@/components/discover/DiscoverJourney.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { capeImage } from '@/utils/capeImage'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'

defineProps({ list: { type: Array, default: () => [] }, loading: { type: Boolean, default: false } })
const when = (iso) => {
  const rel = formatRelative(iso)
  if (/^\d+[mhd]$/.test(rel)) return `${rel} ago`
  // Older than a week: a short date.
  return rel === 'Just now' ? 'just now' : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
const isFirst = (p) => p.featured.nines === 1
const isNew = (p) => Date.now() - new Date(p.featured.at).getTime() < 48 * 3_600_000
// Without the wiki's picture of the cape, the skill's own icon stands in.
function useIcon(e, skill) {
  if (e.target.dataset.fallback) return
  e.target.dataset.fallback = '1'
  e.target.src = skillIconSrc(skill)
}
const shown = ref(null)
function open(p) {
  shown.value = p
  track('discover_journey_open', { skill: p.featured.skill })
}
const visit = () => track('discover_profile_visit', { section: 'fresh_99s' })
</script>
