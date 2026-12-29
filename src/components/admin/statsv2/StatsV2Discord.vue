<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-dc-h">
      <StatsV2PageHead title="Discord bot" :aside="`Last ${rangeText(days)}`" :line="line" />
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!stats" :lines="4" label="Loading the Discord numbers" />
      <template v-else>
        <StatsV2Figures :items="figures" />
        <div class="sv2-tr-chart">
          <StatChart :labels="stats.daily.map((d) => d.day)" :series="[{ key: 'uses', label: 'Commands', color: 'var(--st-a)', values: stats.daily.map((d) => d.uses) }]" :height="170" empty-text="No commands yet." />
        </div>
      </template>
    </section>

    <template v-if="stats">
      <section class="sv2-sec sv2-two" aria-label="Commands">
        <div>
          <h3 class="sv2-sub-h">Most used commands</h3>
          <StatsV2Ranking :items="commands" empty="No commands yet." :limit="8" />
        </div>
        <div>
          <h3 class="sv2-sub-h">Most looked-up players</h3>
          <p v-if="!stats.topPlayers.length" class="sv2-empty">No player has been looked up yet.</p>
          <ul v-else class="sv2-list">
            <li v-for="p in stats.topPlayers.slice(0, 8)" :key="p.username">
              <RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink>
              <span class="sv2-list-num">{{ fmt(p.uses) }}<small>{{ count(p.days, 'day') }}</small></span>
            </li>
          </ul>
        </div>
      </section>

      <section v-if="counted" class="sv2-sec" aria-labelledby="sv2-dc-how">
        <div class="sv2-sec-head"><h2 id="sv2-dc-how" class="sv2-h">How each command went</h2></div>
        <table class="sv2-table sv2-pgt">
          <thead>
            <tr><th>Command</th><th class="is-num">Run</th><th class="is-num sv2-wide">Could not help</th><th class="is-num">Went wrong</th><th class="is-num sv2-wide">Slow</th><th class="is-num sv2-wide">Average</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in stats.commands" :key="c.command">
              <th scope="row"><b class="sv2-pgt-name">/{{ c.command }}</b></th>
              <td class="is-num">{{ fmt(c.uses) }}</td>
              <td class="is-num sv2-wide">{{ fmt(c.sorries) }}</td>
              <td class="is-num" :class="{ 'sv2-down': c.errors }">{{ fmt(c.errors) }}</td>
              <td class="is-num sv2-wide">{{ fmt(c.slow) }}</td>
              <td class="is-num sv2-wide">{{ c.avgMs == null ? '–' : seconds(c.avgMs) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="sv2-note">Could not help: a player not on the hiscores, no numbers yet, and the like. Went wrong: a fault on our side. Slow: took more than 5 seconds.</p>
      </section>

      <section class="sv2-sec" aria-labelledby="sv2-dc-linked">
        <div class="sv2-sec-head"><h2 id="sv2-dc-linked" class="sv2-h">Linked players</h2><span>{{ fmt(stats.linked.total) }} linked with <code>/me set</code> · {{ fmt(stats.linked.recent) }} in {{ rangeText(days) }}</span></div>
        <p v-if="!stats.linked.list.length" class="sv2-empty">Nobody has linked a player yet.</p>
        <ul v-else class="sv2-list">
          <li v-for="p in stats.linked.list.slice(0, 10)" :key="p.username">
            <RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink>
            <span class="sv2-list-num">{{ linkedDay(p.linkedAt) }}<small>{{ p.claimed ? 'profile claimed' : 'not claimed' }}</small></span>
          </li>
        </ul>
      </section>

      <section class="sv2-sec" aria-labelledby="sv2-dc-servers">
        <div class="sv2-sec-head"><h2 id="sv2-dc-servers" class="sv2-h">Servers</h2></div>
        <p v-if="!stats.serverList.length" class="sv2-empty">No server has used a command in {{ rangeText(days) }}.</p>
        <table v-else class="sv2-table sv2-pgt">
          <thead><tr><th>Server</th><th class="is-num">Commands</th><th class="is-num sv2-wide">People</th><th class="sv2-wide">Most used</th><th class="is-num sv2-wide">Last used</th></tr></thead>
          <tbody>
            <tr v-for="s in stats.serverList" :key="s.guildId">
              <th scope="row">
                <RouterLink v-if="s.clan" class="sv2-pgt-name" :to="{ name: 'clan', params: { slug: s.clan.slug } }">{{ s.clan.name }}</RouterLink>
                <b v-else class="sv2-pgt-name">Server</b>
                <CopyButton class="btn-text sv2-dc-id" :action="() => copyId(s.guildId)">{{ s.guildId }}</CopyButton>
              </th>
              <td class="is-num">{{ fmt(s.uses) }}</td>
              <td class="is-num sv2-wide">{{ fmt(s.people) }}</td>
              <td class="sv2-wide">/{{ s.topCommand }}</td>
              <td class="is-num sv2-wide">{{ s.lastDay }}</td>
            </tr>
          </tbody>
        </table>
        <p class="sv2-note">Discord does not share server names with a bot. To find which server an id is, turn on Developer Mode in Discord and copy a server’s id.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import CopyButton from '@/components/CopyButton.vue'
import { useToast } from '@/composables/useToast'
import StatChart from '../stats/StatChart.vue'
import { count, fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// How the Discord bot is used: commands, people, servers, and what goes wrong.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const { showToast } = useToast()
const { data: stats, error, load } = useStatsLoad((d) => statsApi.discord(d), 'Could not load the Discord numbers.')
watch(() => [props.days, props.round], ([d]) => load(d), { immediate: true })
watch(stats, (d) => d && emit('loaded', new Date()))

const problems = computed(() => stats.value?.problems || { timed: 0, sorries: 0, errors: 0 })
const counted = computed(() => problems.value.timed > 0)
const seconds = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)
const linkedDay = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const figures = computed(() => [
  { label: 'Commands run', value: fmt(stats.value.uses), sub: `${fmt(stats.value.dmUses)} in direct messages` },
  { label: 'Different people', value: fmt(stats.value.people), sub: `${fmt(stats.value.dmPeople)} in a direct message` },
  { label: 'Servers', value: fmt(stats.value.servers), sub: 'used it, by server id' },
  { label: 'Went wrong', value: counted.value ? fmt(problems.value.errors + problems.value.sorries) : '–', sub: counted.value ? `${fmt(problems.value.errors)} our side · ${fmt(problems.value.sorries)} could not help` : 'counting began with an update' },
])
const line = computed(() => {
  const s = stats.value
  if (!s) return error.value ? '' : null
  if (!s.uses) return 'No command has been run in this time yet.'
  const out = [num(fmt(s.uses), 'good'), ' commands from ', num(fmt(s.people)), ' people in ', num(fmt(s.servers)), ` ${s.servers === 1 ? 'server' : 'servers'}`]
  if (counted.value && problems.value.errors) out.push(', ', num(fmt(problems.value.errors), 'bad'), ' went wrong on our side')
  return [...out, '.']
})
const commands = computed(() => (stats.value?.commands || []).map((c) => ({ key: c.command, label: `/${c.command}`, value: c.uses })))
async function copyId(id) {
  try {
    await navigator.clipboard.writeText(id)
    showToast('Server id copied')
    return true
  } catch {
    showToast('Could not copy the id.')
    return false
  }
}
</script>
