<template>
  <!-- A clan's Activity tab: its records, and what has happened in the last 30 days -->
  <div class="cav" :class="{ 'is-compact': compact }">
    <section class="cl-sec cav-records" aria-labelledby="cav-rec-h">
      <header class="cl-sec-head"><h2 id="cav-rec-h" class="sec-title">Records</h2><span class="dash-hint">the best of every member</span></header>
      <div v-if="loading" class="cav-grid dash-sk" aria-busy="true" aria-label="Loading records">
        <div v-for="n in 4" :key="n" class="cav-rec" aria-hidden="true"><span class="cav-rec-label sk sk-w80">Biggest day</span><b class="cav-rec-value sk sk-w100">0.0M XP</b><span class="cav-rec-who sk sk-w140">Player name</span></div>
      </div>
      <ul v-else-if="data && data.records.length" class="cav-grid">
        <li v-for="r in data.records" :key="r.key" class="cav-rec">
          <span class="cav-rec-label">{{ r.title }}</span>
          <b class="cav-rec-value">{{ recordValueText(r) }}</b>
          <span class="cav-rec-who">
            <RouterLink v-if="r.holder" :to="{ name: 'playerDetail', params: { username: r.holder.username } }">{{ r.holder.displayName }}</RouterLink>
            <RouterLink v-else-if="r.competition" :to="{ name: 'competition', params: { id: r.competition.id } }">{{ r.competition.title }}</RouterLink>
            <template v-if="recordWhen(r)"> · {{ recordWhen(r) }}</template>
          </span>
        </li>
      </ul>
      <p v-else class="dash-empty">{{ failed ? 'Could not load the records. Try again in a moment.' : 'Records appear once the clan has a few days of tracking behind it.' }}</p>
    </section>

    <section class="cl-sec cav-recent" aria-labelledby="cav-feed-h">
      <header class="cl-sec-head">
        <h2 id="cav-feed-h" class="sec-title">Recent activity</h2>
        <button v-if="compact && data && data.feed.length > FEED_SHOWN" class="btn-text" type="button" @click="emit('more')">All activity →</button>
        <span v-else class="dash-hint">last 30 days</span>
      </header>
      <ul v-if="loading" class="cav-feed dash-sk" aria-busy="true" aria-label="Loading activity">
        <li v-for="n in 6" :key="n" class="cav-item" aria-hidden="true"><span class="cav-ico sk" /><span class="cav-text sk sk-w300">Player reached 99 Skill</span><small class="sk sk-w60">3 hours ago</small></li>
      </ul>
      <ul v-else-if="data && data.feed.length" class="cav-feed">
        <li v-for="(i, n) in shownFeed" :key="`${i.kind}-${i.at}-${n}`" class="cav-item">
          <span class="cav-ico" aria-hidden="true"><img :src="iconOf(i)" alt="" width="22" height="22" /></span>
          <span class="cav-text">
            <template v-if="i.kind === 'milestone'">
              <RouterLink :to="{ name: 'playerDetail', params: { username: i.player.username } }">{{ i.player.displayName }}</RouterLink> reached <b>{{ i.title }}</b>
            </template>
            <template v-else-if="i.kind === 'competition_started'">
              <RouterLink :to="{ name: 'competition', params: { id: i.competition.id } }">{{ i.competition.title }}</RouterLink> started<template v-if="i.entrants"> with <b>{{ i.entrants }} {{ i.entrants === 1 ? 'player' : 'players' }}</b></template>
            </template>
            <template v-else-if="i.kind === 'bingo_finished'">
              <RouterLink :to="{ name: 'clanBingo', params: { slug, id: i.bingo.id } }">{{ i.bingo.title }}</RouterLink> ended: <b>{{ i.winner.name }}</b> won with {{ i.winner.blackout ? 'a full board' : `${i.winner.tiles} of ${i.winner.total} tiles` }}
            </template>
            <template v-else>
              <template v-if="i.winner"><RouterLink :to="{ name: 'playerDetail', params: { username: i.winner.username } }">{{ i.winner.displayName }}</RouterLink> won </template>
              <RouterLink :to="{ name: 'competition', params: { id: i.competition.id } }">{{ i.competition.title }}</RouterLink><template v-if="i.winner"> with <b>{{ i.winner.text }}</b></template><template v-else> finished with no winner</template>
            </template>
          </span>
          <small :title="new Date(i.at).toLocaleString()">{{ agoText(i.at) }}</small>
        </li>
      </ul>
      <p v-else class="dash-empty">{{ failed ? 'Could not load the activity. Try again in a moment.' : 'Nothing yet. 99s, big milestones and competition results show up here as they happen.' }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { clansApi } from '@/api/clans'
import { metricIcon } from '@/utils/competitionMetric'
import { skillIconSrc } from '@/utils/osrsSkills'
import { agoText, recordValueText, recordWhen } from '@/utils/clanActivity'

const props = defineProps({
  slug: { type: String, required: true },
  // On the Overview: the latest few things first, then the records, and a link to the whole tab.
  compact: { type: Boolean, default: false },
})
const emit = defineEmits(['loaded', 'more'])
const FEED_SHOWN = 8
const data = ref(null)
const loading = ref(true)
const failed = ref(false)
const shownFeed = computed(() => (props.compact ? data.value.feed.slice(0, FEED_SHOWN) : data.value.feed))

// A milestone wears its skill's icon (or Overall's), a competition its skill's or boss's.
const iconOf = (i) => (i.kind === 'milestone' ? skillIconSrc(i.skill || 'Overall') : i.kind === 'bingo_finished' ? skillIconSrc('Overall') : metricIcon(i.competition))

onMounted(async () => {
  try {
    data.value = await clansApi.activity(props.slug)
    emit('loaded', data.value)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})
</script>
