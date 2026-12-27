<template>
  <div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!stats" class="st-empty">Loading…</p>
    <template v-else>
      <section class="st-tiles is-four" aria-label="Summary">
        <div class="st-tile">
          <span class="st-tile-label">Commands run</span>
          <b class="st-tile-num">{{ fmt(stats.uses) }}</b>
          <small>in {{ rangeText(days) }} · {{ fmt(stats.dmUses) }} in direct messages</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Different people</span>
          <b class="st-tile-num is-visits">{{ fmt(stats.people) }}</b>
          <small>{{ fmt(stats.dmPeople) }} used it in a direct message</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Servers that used it</span>
          <b class="st-tile-num">{{ fmt(stats.servers) }}</b>
          <small>in {{ rangeText(days) }}, by server id</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Went wrong</span>
          <b class="st-tile-num">{{ counted ? fmt(problems.errors + problems.sorries) : '-' }}</b>
          <small v-if="counted">{{ fmt(problems.errors) }} on our side · {{ fmt(problems.sorries) }} we could not help with</small>
          <small v-else>Counting began with this update</small>
        </div>
      </section>

      <div class="st-pair">
        <section class="st-card" aria-labelledby="st-dc-daily">
          <div class="st-card-head"><h2 id="st-dc-daily" class="sec-title">Commands a day</h2></div>
          <StatBars :items="daily" color="var(--st-a)" empty-text="No commands yet." />
          <p class="st-note">The last {{ stats.daily.length }} {{ stats.daily.length === 1 ? 'day' : 'days' }}. Counting began when this page was added.</p>
        </section>
        <section class="st-card" aria-labelledby="st-dc-cmds">
          <div class="st-card-head"><h2 id="st-dc-cmds" class="sec-title">Most used commands</h2></div>
          <StatBars :items="commands" color="var(--st-c)" empty-text="No commands yet." />
        </section>
      </div>

      <section v-if="counted" class="st-card" aria-labelledby="st-dc-how">
        <div class="st-card-head"><h2 id="st-dc-how" class="sec-title">How each command went</h2></div>
        <div class="st-table-wrap">
          <table class="st-table">
            <thead><tr><th>Command</th><th>Run</th><th>Could not help</th><th>Went wrong</th><th>Slow</th><th>Average time</th></tr></thead>
            <tbody>
              <tr v-for="c in stats.commands" :key="c.command" :class="{ 'is-zero': !c.errors && !c.sorries && !c.slow }">
                <th scope="row">/{{ c.command }}</th>
                <td>{{ fmt(c.uses) }}</td>
                <td>{{ fmt(c.sorries) }}</td>
                <td>{{ fmt(c.errors) }}</td>
                <td>{{ fmt(c.slow) }}</td>
                <td>{{ c.avgMs == null ? '-' : seconds(c.avgMs) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="st-note">Could not help: a player that is not on the hiscores, no numbers yet, and the like. Went wrong: a fault on our side (it is in the server log). Slow: took more than 5 seconds to work out. Average time: {{ problems.avgMs == null ? '-' : seconds(problems.avgMs) }} across {{ fmt(problems.timed) }} commands since counting began.</p>
      </section>

      <div class="st-pair">
        <section class="st-card" aria-labelledby="st-dc-players">
          <div class="st-card-head"><h2 id="st-dc-players" class="sec-title">Most looked-up players</h2></div>
          <p v-if="!stats.topPlayers.length" class="st-empty">No player has been looked up yet. Counting began with this update.</p>
          <div v-else class="st-table-wrap">
            <table class="st-table">
              <thead><tr><th>Player</th><th>Lookups</th><th>Days</th></tr></thead>
              <tbody>
                <tr v-for="p in stats.topPlayers" :key="p.username">
                  <th scope="row"><RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink></th>
                  <td>{{ fmt(p.uses) }}</td>
                  <td>{{ fmt(p.days) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="st-note">Every time a command is about a player, typed or from their link. Nothing says who asked. Players claimed by owner and admin accounts are left out.</p>
        </section>
        <section class="st-card" aria-labelledby="st-dc-linked">
          <div class="st-card-head"><h2 id="st-dc-linked" class="sec-title">Linked players</h2></div>
          <p class="st-note dc-linked-sum"><b>{{ fmt(stats.linked.total) }}</b> linked with <code>/me set</code>, <b>{{ fmt(stats.linked.recent) }}</b> of them in the last {{ rangeText(days) }}, and <b>{{ fmt(stats.linked.claimed) }}</b> with a claimed TickGains profile.</p>
          <p v-if="!stats.linked.list.length" class="st-empty">Nobody has linked a player yet.</p>
          <div v-else class="st-table-wrap">
            <table class="st-table">
              <thead><tr><th>Player</th><th>Linked</th><th>Profile claimed</th></tr></thead>
              <tbody>
                <tr v-for="p in stats.linked.list" :key="p.username">
                  <th scope="row"><RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName }}</RouterLink></th>
                  <td>{{ linkedDay(p.linkedAt) }}</td>
                  <td>{{ p.claimed ? 'Yes' : '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="stats.linked.total > stats.linked.list.length" class="st-note">The newest {{ stats.linked.list.length }} are shown.</p>
          <p class="st-note">Players claimed by owner and admin accounts are left out.</p>
        </section>
      </div>

      <section class="st-card" aria-labelledby="st-dc-servers">
        <div class="st-card-head"><h2 id="st-dc-servers" class="sec-title">Servers</h2></div>
        <p v-if="!stats.serverList.length" class="st-empty">No server has used a command in {{ rangeText(days) }}.</p>
        <div v-else class="st-table-wrap">
          <table class="st-table">
            <thead><tr><th>Server</th><th>Commands</th><th>People</th><th>Most used</th><th>Last used</th></tr></thead>
            <tbody>
              <tr v-for="s in stats.serverList" :key="s.guildId">
                <th scope="row">
                  <RouterLink v-if="s.clan" :to="{ name: 'clan', params: { slug: s.clan.slug } }">{{ s.clan.name }}</RouterLink>
                  <span v-else>Server</span>
                  <CopyButton class="btn-text dc-id" :action="() => copyId(s.guildId)">{{ s.guildId }}</CopyButton>
                </th>
                <td>{{ fmt(s.uses) }}</td>
                <td>{{ fmt(s.people) }}</td>
                <td>/{{ s.topCommand }}</td>
                <td>{{ s.lastDay }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="st-note">Discord does not share server names with a bot like this one. To find out which server an id is, turn on Developer Mode in Discord (Settings, Advanced), right-click a server you are in and choose Copy Server ID. A name shown here belongs to a clan that connected a Discord channel from that server. People are counted by a short one-way code, never by their Discord id.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import CopyButton from '@/components/CopyButton.vue'
import StatBars from './StatBars.vue'
import { fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'
import { useToast } from '@/composables/useToast'

const props = defineProps({ days: { type: Number, required: true } })
const { showToast } = useToast()

const { data: stats, error, load } = useStatsLoad((d) => statsApi.discord(d), 'Could not load the Discord numbers.')
watch(() => props.days, (d) => load(d), { immediate: true })

const problems = computed(() => stats.value?.problems || { timed: 0, sorries: 0, errors: 0, slow: 0, avgMs: null })
// Commands that finished and were counted since the outcomes began to be kept.
const counted = computed(() => problems.value.timed > 0)
const seconds = (ms) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)
const linkedDay = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

const daily = computed(() => (stats.value?.daily || []).slice(-14).map((d) => ({ key: d.day, label: d.day.slice(5), value: d.uses })))
const commands = computed(() => (stats.value?.commands || []).slice(0, 12).map((c) => ({ key: c.command, label: `/${c.command}`, value: c.uses })))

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
