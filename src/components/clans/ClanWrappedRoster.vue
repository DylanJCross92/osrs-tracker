<template>
  <div class="cwy-roster">
    <label class="cwy-find">
      <span class="sr-only">Find a member</span>
      <input v-model="query" type="search" name="find-member" placeholder="Find a member" autocomplete="off" data-1p-ignore spellcheck="false" />
    </label>
    <p v-if="query.trim() && rows.length" class="cwy-find-note" role="status">{{ rows.length === 1 ? '1 member matches.' : `${rows.length.toLocaleString('en-US')} members match.` }}</p>
    <p v-if="!rows.length" class="cwy-find-none" role="status">No one called "{{ query.trim() }}" gained XP in {{ year }}.</p>

    <ol v-else class="cwy-people">
      <li v-for="p in shown" :key="p.username" class="cwy-person">
        <span class="cwy-pos" :class="{ first: p.rank === 1 }">{{ p.rank }}</span>
        <span class="cwy-face"><PlayerAvatar :name="p.username" /></span>
        <span class="cwy-person-main">
          <RouterLink class="cwy-name" :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink>
          <span class="cwy-person-meta">Top {{ p.top }}% · {{ p.days.toLocaleString('en-US') }} {{ p.days === 1 ? 'day' : 'days' }}<template v-if="p.streak > 2"> · {{ p.streak }} in a row</template><template v-if="p.skill"> · mostly {{ p.skill }}</template></span>
        </span>
        <span class="cwy-bar" aria-hidden="true"><i :style="{ width: `${Math.max(Math.round((p.xp / topXp) * 100), 2)}%` }" /></span>
        <span class="cwy-val">+{{ formatXp(p.xp) }}</span>
      </li>
    </ol>

    <button v-if="rows.length > shown.length" type="button" class="btn btn-ghost cwy-more" @click="count += PAGE">Show {{ Math.min(PAGE, rows.length - shown.length) }} more</button>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { formatXp } from '@/utils/osrsSkills'

// Everyone who gained XP in the year, best first, with a box to find yourself in a clan of hundreds. roster rows are
// [username, display name, XP, days they gained, longest run of days, favourite skill].
const props = defineProps({
  roster: { type: Array, default: () => [] },
  year: { type: Number, required: true },
})

const PAGE = 20
const query = ref('')
const count = ref(PAGE)
watch(query, () => (count.value = PAGE))

const all = computed(() => props.roster.map((r, i) => ({ rank: i + 1, username: r[0], displayName: r[1], xp: r[2], days: r[3], streak: r[4], skill: r[5], top: Math.max(1, Math.ceil(((i + 1) / props.roster.length) * 100)) })))
const topXp = computed(() => all.value[0]?.xp || 1)
const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? all.value.filter((p) => p.displayName.toLowerCase().includes(q) || p.username.toLowerCase().includes(q)) : all.value
})
const shown = computed(() => rows.value.slice(0, count.value))
</script>
