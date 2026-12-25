<template>
  <section class="cld" aria-label="Leaders">
    <!-- The clans gaining the most XP this week -->
    <div class="cld-col">
      <header class="cld-head"><h2 class="sec-title">Top clans this week</h2><span class="dash-hint">XP gained by every member</span></header>
      <ol v-if="top.length" class="cld-list">
        <li v-for="(c, i) in top" :key="c.slug">
          <RouterLink class="cld-row" :to="{ name: 'clan', params: { slug: c.slug } }">
            <span class="cld-rank" :class="{ gold: i === 0 }" aria-hidden="true">{{ i + 1 }}</span>
            <span class="cld-main">
              <b>{{ c.name }}</b>
              <small>{{ c.memberCount }} {{ c.memberCount === 1 ? 'member' : 'members' }}<template v-if="c.topMembers?.[0]?.weekGain > 0"> · led by {{ c.topMembers[0].displayName }}</template></small>
            </span>
            <span class="cld-gain">+{{ formatXp(c.weekGain) }}</span>
          </RouterLink>
        </li>
      </ol>
      <p v-else class="dash-empty">No clan has gained XP this week yet.</p>
    </div>

    <!-- What is being raced for right now, and who is ahead -->
    <div class="cld-col">
      <header class="cld-head"><h2 class="sec-title">Top competitions</h2><span class="dash-hint">{{ live.length ? `${live.length} live, most players first` : 'most players first' }}</span></header>
      <ul v-if="loading" class="cld-list" aria-busy="true" aria-label="Loading competitions">
        <li v-for="n in 3" :key="n" class="cld-sk"><span class="sk sk-w200">Competition name</span><span class="sk sk-w140">Leader</span></li>
      </ul>
      <ul v-else-if="liveShown.length" class="cld-list">
        <li v-for="c in liveShown" :key="c.id">
          <RouterLink class="cld-row" :to="{ name: 'competition', params: { id: c.id } }">
            <span class="cld-ico" aria-hidden="true"><img :src="iconForName(skillOf(c))" alt="" width="24" height="24" /></span>
            <span class="cld-main">
              <b>{{ c.title }}</b>
              <small>{{ c.clan.name }} · {{ c.entrants }} {{ c.entrants === 1 ? 'player' : 'players' }}<template v-if="c.top"> · {{ c.top.displayName }} leads</template></small>
            </span>
            <span class="cld-gain" :class="{ 'is-time': !c.top }">{{ c.top ? (c.metric === 'activity' ? gainText(c, c.top.gain) : `+${formatXp(c.top.gain)}`) : whenText(c, now) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="dash-empty">Nothing is running right now. <button class="btn-text" type="button" @click="$emit('start')">Run one with your clan →</button></p>
      <p v-if="live.length > liveShown.length" class="cld-more">{{ live.length - liveShown.length }} more in Competitions below</p>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { skillOf, whenText } from '@/utils/exploreCompetitions'
import { formatXp } from '@/utils/osrsSkills'
import { gainText, iconForName } from '@/utils/competitionMetric'

// The top of the Clans page: the clans ahead this week and the biggest competitions running, side by side.
const props = defineProps({ clans: { type: Array, default: () => [] }, live: { type: Array, default: () => [] }, loading: { type: Boolean, default: false } })
defineEmits(['start'])

const now = Date.now()
const top = computed(() => props.clans.filter((c) => c.weekGain > 0).slice(0, 5))
// The most popular first; a tie goes to the one that ends soonest.
const liveShown = computed(() => [...props.live].sort((a, b) => (b.entrants || 0) - (a.entrants || 0) || new Date(a.endsAt) - new Date(b.endsAt)).slice(0, 5))
</script>
