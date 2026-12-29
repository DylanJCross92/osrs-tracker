<!-- Clans and their competitions side by side: the clans with the most XP this week, and the competitions with the most people in them. -->
<template>
  <section v-if="loading || clans.length || comps.length" id="top-clans" class="dsc-sec" aria-labelledby="dsc-clans-h">
    <div class="dsc-sec-head">
      <h2 id="dsc-clans-h">Clans</h2>
      <RouterLink class="dsc-more" :to="{ name: 'clans' }" @click="visit('all')">All clans →</RouterLink>
    </div>

    <div class="dsc-split">
      <!-- The clans that gained the most XP this week -->
      <div class="dsc-half">
        <h3 class="dsc-sub">Top clans <small>most XP this week</small></h3>
        <div v-if="loading" class="dsc-clans dsc-sk" aria-busy="true" aria-label="Loading the top clans">
          <div v-for="i in 4" :key="i" class="dsc-clan" />
        </div>
        <p v-else-if="!clans.length" class="dsc-empty">No clan has gained XP this week yet.</p>
        <template v-else>
          <!-- The leader gets a block of its own, with the members who gained the most for it -->
          <article class="dsc-lead">
            <p class="dsc-lead-tag">Leading the week</p>
            <div class="dsc-lead-top">
              <div class="dsc-lead-who">
                <RouterLink class="dsc-cover dsc-lead-name" :to="{ name: 'clan', params: { slug: clans[0].slug } }" @click="visit('clan')">{{ clans[0].name }}</RouterLink>
                <small>{{ clans[0].memberCount }} {{ clans[0].memberCount === 1 ? 'member' : 'members' }}</small>
              </div>
              <b class="dsc-clan-xp">+{{ formatXp(clans[0].weekGain) }}<small>XP</small></b>
            </div>
            <ul v-if="clans[0].topMembers?.length" class="dsc-lead-crew" aria-label="Members who gained the most">
              <li v-for="m in clans[0].topMembers.slice(0, 3)" :key="m.username">
                <span class="dsc-lead-av" aria-hidden="true"><PlayerAvatar :name="m.username" /></span>
                <span class="dsc-lead-m"><b>{{ m.displayName }}</b><small>+{{ formatXp(m.weekGain) }}</small></span>
              </li>
            </ul>
          </article>
          <ol v-if="clans.length > 1" class="dsc-clans" start="2">
            <li v-for="(c, i) in clans.slice(1)" :key="c.slug" class="dsc-clan dsc-clan-row">
              <span class="dsc-clan-rank">{{ i + 2 }}</span>
              <div class="dsc-clan-main">
                <RouterLink class="dsc-cover dsc-clan-name" :to="{ name: 'clan', params: { slug: c.slug } }" @click="visit('clan')">{{ c.name }}</RouterLink>
                <small class="dsc-clan-meta">{{ c.memberCount }} {{ c.memberCount === 1 ? 'member' : 'members' }}</small>
              </div>
              <span class="dsc-clan-bar" aria-hidden="true" :title="`${share(c.weekGain)}% of the leader's week`"><i :style="{ width: barWidth(c.weekGain) }" /></span>
              <b class="dsc-clan-xp">+{{ formatXp(c.weekGain) }}<small>XP</small></b>
            </li>
          </ol>
        </template>
      </div>

      <!-- The competitions with the most people in them right now (the latest finished ones when nothing is running) -->
      <div class="dsc-half">
        <h3 class="dsc-sub">Top competitions <small>{{ live.length ? 'live now' : 'latest results' }}</small></h3>
        <div v-if="loading" class="dsc-clans dsc-sk" aria-busy="true" aria-label="Loading the top competitions">
          <div v-for="i in 4" :key="i" class="dsc-clan" />
        </div>
        <p v-else-if="!comps.length" class="dsc-empty">No competitions running. Start one from your clan page.</p>
        <ul v-else class="dsc-clans">
          <li v-for="c in comps" :key="`${c.isBingo ? 'b' : 'c'}${c.id}`" class="dsc-clan dsc-comp">
            <span class="dsc-comp-ico" aria-hidden="true">
              <svg v-if="c.isBingo" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
              <img v-else :src="iconForName(skillOf(c))" alt="" width="24" height="24" />
            </span>
            <div class="dsc-clan-main">
              <RouterLink class="dsc-cover dsc-clan-name" :to="c.isBingo ? { name: 'clanBingo', params: { slug: c.clan.slug, id: c.id } } : { name: 'competition', params: { id: c.id } }" @click="visit('competition')">{{ c.title }}</RouterLink>
              <small class="dsc-clan-meta">{{ c.isBingo ? 'Bingo' : c.label }} · {{ c.clan.name }} · {{ whenText(c, now) }}</small>
            </div>
            <span class="dsc-comp-stat">
              <template v-if="c.isBingo">
                <template v-if="c.leader"><b>{{ c.leader.name }}</b><small>{{ c.leader.blackout ? 'full board' : `${c.leader.tiles} of ${c.size * c.size}` }}</small></template>
                <b v-else>{{ c.entrants }} {{ c.entrants === 1 ? 'team' : 'teams' }}</b>
              </template>
              <template v-else-if="c.top"><b>{{ c.top.displayName }}</b><small>{{ gainText(c, c.top.gain) }}</small></template>
              <template v-else-if="c.leader"><b>{{ c.leader.displayName }}</b><small>{{ gainText(c, c.leader.gain) }}</small></template>
              <b v-else>{{ c.entrants }} {{ c.entrants === 1 ? 'player' : 'players' }}</b>
            </span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { clansApi, competitionsApi } from '@/api/clans'
import { formatXp } from '@/utils/osrsSkills'
import { gainText, iconForName } from '@/utils/competitionMetric'
import { skillOf, whenText } from '@/utils/exploreCompetitions'
import { track } from '@/utils/analytics'

const SHOWN = 4
const all = ref(null)
// The site's own weekly race is open to everyone, so it is not a clan to rank. Clans that gained nothing this week are left out.
const clans = computed(() =>
  (all.value || [])
    .filter((c) => !c.official && c.weekGain > 0)
    .sort((a, b) => b.weekGain - a.weekGain)
    .slice(0, SHOWN),
)
const explore = ref(null)
const now = Date.now()
// Live ones first, the most people in them on top; with none live, the latest results.
const live = computed(() => [...(explore.value?.live || [])].sort((a, b) => b.entrants - a.entrants))
const comps = computed(() => (live.value.length ? live.value : explore.value?.completed || []).slice(0, SHOWN))
const loading = computed(() => all.value === null || explore.value === null)
const top = computed(() => clans.value[0]?.weekGain || 1)
const share = (xp) => Math.max(1, Math.round((xp / top.value) * 100))
const barWidth = (xp) => `${Math.max(4, share(xp))}%`
const visit = (target) => track('discover_top_clans', { target })

clansApi
  .list()
  .then((res) => {
    all.value = res?.clans || []
  })
  .catch(() => {
    all.value = [] // the section simply stays out of the way if the clans cannot be read
  })
competitionsApi
  .explore()
  .then((res) => {
    explore.value = res || {}
  })
  .catch(() => {
    explore.value = {}
  })
</script>
