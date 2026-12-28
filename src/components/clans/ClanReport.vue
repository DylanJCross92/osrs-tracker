<template>
  <!-- The Member report, for the owner and moderators: who has gone quiet, who is ready for a promotion and who is new -->
  <div class="crp">
    <div v-if="loading" class="crp-sum dash-sk" aria-busy="true" aria-label="Loading the report">
      <div v-for="n in 4" :key="n" class="crp-stat" aria-hidden="true"><b class="sk sk-w60">00</b><span class="sk sk-w80">Members</span></div>
    </div>
    <p v-else-if="failed" class="dash-empty">Could not load the report. Try again in a moment.</p>

    <template v-else-if="data">
      <dl class="crp-sum">
        <div class="crp-stat"><dd>{{ data.summary.total }}</dd><dt>Members</dt></div>
        <div class="crp-stat"><dd>{{ data.summary.activeWeek }}</dd><dt>Gained XP this week</dt></div>
        <div class="crp-stat" :class="{ 'is-warn': data.summary.quiet30 }"><dd>{{ data.summary.quiet30 }}</dd><dt>Quiet 30+ days</dt></div>
        <div class="crp-stat"><dd>{{ data.summary.newMembers }}</dd><dt>Joined in {{ NEW_DAYS }} days</dt></div>
      </dl>

      <!-- Gone quiet -->
      <section class="cl-sec" aria-labelledby="crp-quiet-h">
        <header class="cl-sec-head">
          <h2 id="crp-quiet-h" class="sec-title">Gone quiet</h2>
          <span class="dash-hint">no XP gained for</span>
          <div class="cbg-tabs crp-days" role="tablist" aria-label="Quiet for at least">
            <button v-for="d in DAYS" :key="d" type="button" class="cbg-tab" :class="{ on: quietDays === d }" role="tab" :aria-selected="quietDays === d" @click="quietDays = d">{{ d }}+ days</button>
          </div>
        </header>
        <ul v-if="quiet.length" class="crp-list">
          <li v-for="m in quiet" :key="m.username" class="crp-row">
            <RouterLink class="crp-name" :to="{ name: 'playerDetail', params: { username: m.username } }">{{ m.displayName }}</RouterLink>
            <span class="crp-rank">{{ rankOf(m) }}</span>
            <span class="crp-fact is-warn">{{ quietText(m) }}</span>
            <span class="crp-meta">{{ m.lastGainAt ? `last gained ${dateText(m.lastGainAt)}` : 'no gain on record' }}</span>
          </li>
        </ul>
        <p v-else class="dash-empty">Nobody has been quiet for {{ quietDays }} days or more. Everyone is gaining.</p>
        <div v-if="quiet.length" class="crp-actions">
          <CopyButton class="btn btn-ghost" :action="() => copyNames(quiet)">Copy {{ quiet.length }} {{ quiet.length === 1 ? 'name' : 'names' }}</CopyButton>
          <span class="crp-note">{{ data.summary.untracked ? `${data.summary.untracked} not tracked yet are left out. ` : '' }}Counts the days since total XP last went up, from hiscores checks (up to {{ data.windowDays }} days back).</span>
        </div>
      </section>

      <!-- Ready for a promotion -->
      <section class="cl-sec" aria-labelledby="crp-promo-h">
        <header class="cl-sec-head"><h2 id="crp-promo-h" class="sec-title">Ready for a promotion</h2><span class="dash-hint">your rule, applied to the members</span></header>
        <div class="crp-rule">
          <label class="clan-field">
            <span>In the clan for at least (days)</span>
            <input v-model="ruleDays" type="text" inputmode="numeric" maxlength="4" autocomplete="off" data-1p-ignore @input="ruleDays = ruleDays.replace(/\D/g, '')" />
          </label>
          <label class="clan-field">
            <span>Total level of at least</span>
            <input v-model="ruleLevel" type="text" inputmode="numeric" maxlength="4" placeholder="Any" autocomplete="off" data-1p-ignore @input="ruleLevel = ruleLevel.replace(/\D/g, '')" />
          </label>
          <label class="crp-check">
            <input v-model="ruleActive" type="checkbox" />
            <span>Gained XP in the last {{ ACTIVE_DAYS }} days</span>
          </label>
        </div>
        <ul v-if="ready.length" class="crp-list">
          <li v-for="m in ready" :key="m.username" class="crp-row">
            <RouterLink class="crp-name" :to="{ name: 'playerDetail', params: { username: m.username } }">{{ m.displayName }}</RouterLink>
            <span class="crp-rank">{{ rankOf(m) }}</span>
            <span class="crp-fact">{{ daysText(m.daysInClan) }} in the clan</span>
            <span class="crp-meta">{{ m.overallLevel ? `total level ${m.overallLevel.toLocaleString('en-US')}` : 'level not known yet' }}</span>
          </li>
        </ul>
        <p v-else class="dash-empty">Nobody meets that rule yet. Lower the days or the level to widen it.</p>
        <div v-if="ready.length" class="crp-actions">
          <CopyButton class="btn btn-ghost" :action="() => copyNames(ready)">Copy {{ ready.length }} {{ ready.length === 1 ? 'name' : 'names' }}</CopyButton>
          <span class="crp-note">The owner and moderators are left out. Change ranks in the game, then copy the names to your clan's chat.</span>
        </div>
      </section>

      <!-- New members -->
      <section class="cl-sec" aria-labelledby="crp-new-h">
        <header class="cl-sec-head"><h2 id="crp-new-h" class="sec-title">New members</h2><span class="dash-hint">joined in the last {{ NEW_DAYS }} days</span></header>
        <ul v-if="fresh.length" class="crp-list">
          <li v-for="m in fresh" :key="m.username" class="crp-row">
            <RouterLink class="crp-name" :to="{ name: 'playerDetail', params: { username: m.username } }">{{ m.displayName }}</RouterLink>
            <span class="crp-rank">{{ rankOf(m) }}</span>
            <span class="crp-fact">joined {{ m.daysInClan === 0 ? 'today' : `${daysText(m.daysInClan)} ago` }}</span>
            <span class="crp-meta">{{ m.overallLevel ? `total level ${m.overallLevel.toLocaleString('en-US')}` : 'level not known yet' }}</span>
          </li>
        </ul>
        <p v-else class="dash-empty">Nobody has joined lately.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/clan-report.css'
import { computed, onMounted, ref } from 'vue'
import { clansApi } from '@/api/clans'
import CopyButton from '@/components/CopyButton.vue'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'

const props = defineProps({ slug: { type: String, required: true } })

const DAYS = [7, 14, 30, 60, 90]
const NEW_DAYS = 14
const ACTIVE_DAYS = 14
const loading = ref(true)
const failed = ref(false)
const data = ref(null)
const quietDays = ref(30)
// The promotion rule the leader is looking at; it only filters what is already loaded.
const ruleDays = ref('90')
const ruleLevel = ref('')
const ruleActive = ref(true)

onMounted(async () => {
  try {
    data.value = await clansApi.report(props.slug)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})

const members = computed(() => data.value?.members || [])
const quiet = computed(() => members.value.filter((m) => !m.isOwner && m.quietDays != null && m.quietDays >= quietDays.value))
const ready = computed(() => {
  const days = Number(ruleDays.value) || 0
  const level = Number(ruleLevel.value) || 0
  return members.value
    .filter((m) => !m.isOwner && m.role !== 'mod' && m.daysInClan >= days && (!level || (m.overallLevel || 0) >= level) && (!ruleActive.value || (m.quietDays != null && !m.quietAtLeast && m.quietDays < ACTIVE_DAYS)))
    .sort((a, b) => b.daysInClan - a.daysInClan)
})
const fresh = computed(() => members.value.filter((m) => m.daysInClan < NEW_DAYS).sort((a, b) => a.daysInClan - b.daysInClan))

const rankOf = (m) => (m.isOwner ? 'Owner' : m.role === 'mod' ? 'Moderator' : m.rankTitle || 'Member')
const daysText = (n) => (n === 1 ? '1 day' : n >= 365 ? `${(n / 365).toFixed(1).replace(/\.0$/, '')} years` : n >= 60 ? `${Math.round(n / 30)} months` : `${n} days`)
const quietText = (m) => (m.quietAtLeast ? `${m.quietDays}+ days quiet` : `${daysText(m.quietDays)} quiet`)
const dateText = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

const { showToast } = useToast()
async function copyNames(list) {
  try {
    await navigator.clipboard.writeText(list.map((m) => m.displayName).join(', '))
    track('clan_report_copy', { count: list.length })
    return true
  } catch {
    showToast('Could not copy. Select the names and copy them by hand.')
    return false
  }
}
</script>
