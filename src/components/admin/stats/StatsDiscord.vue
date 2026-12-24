<template>
  <div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!stats" class="st-empty">Loading…</p>
    <template v-else>
      <section class="st-tiles" aria-label="Summary">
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
