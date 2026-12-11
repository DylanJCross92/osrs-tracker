<template>
  <section id="fresh-99s" class="dsc-sec" aria-labelledby="dsc-nines-h">
    <div class="dsc-sec-head"><h2 id="dsc-nines-h">Fresh 99s</h2></div>
    <div v-if="loading" class="dsc-nines dsc-sk" aria-busy="true" aria-label="Loading the newest 99s">
      <div v-for="i in 8" :key="i" class="dsc-nine" />
    </div>
    <p v-else-if="!list.length" class="dsc-empty">No new 99s have been seen yet. The next one lands here.</p>
    <div v-else class="dsc-nines">
      <article v-for="p in list" :key="`${p.id}:${p.featured.skill}`" class="dsc-nine">
        <span class="dsc-medal"><img :src="skillIconSrc(p.featured.skill)" alt="" width="20" height="20" /></span>
        <span class="dsc-nine-text">
          <RouterLink class="dsc-cover" :to="{ name: 'playerDetail', params: { username: p.username } }" @click="visit">{{ p.displayName }}</RouterLink>
          <small>99 {{ p.featured.skill }} · {{ when(p.featured.at) }}</small>
        </span>
        <CheerPill compact source="fresh_99s" :player-id="p.id" :skill="p.featured.skill" type="skill_level" :value="99" :count="p.featured.cheers || 0" :about="`${p.displayName} on 99 ${p.featured.skill}`" />
      </article>
    </div>
  </section>
</template>

<script setup>
import CheerPill from '@/components/CheerPill.vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'

defineProps({ list: { type: Array, default: () => [] }, loading: { type: Boolean, default: false } })
const when = (iso) => {
  const rel = formatRelative(iso)
  if (/^\d+[mhd]$/.test(rel)) return `${rel} ago`
  // Older than a week: a short date, so the card's line is not cut off.
  return rel === 'Just now' ? 'just now' : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
const visit = () => track('discover_profile_visit', { section: 'fresh_99s' })
</script>
