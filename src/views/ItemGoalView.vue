<template>
  <div v-if="item" class="ip planner">
    <!-- the same back link and width as a skill plan's page -->
    <div class="ip-crumb">
      <button v-if="fromSearch" type="button" class="hero-back" @click="router.back()">← Back to search</button>
      <RouterLink v-else class="hero-back" :to="{ name: 'planner' }">← My plan</RouterLink>
    </div>

    <header class="ip-head">
      <span class="ip-pic"><ItemWiki :item="item" picture><ItemPicture :icon="row.iconFile" :name="item.name" :size="96" width="96" height="96" /></ItemWiki></span>
      <div class="ip-title">
        <h1>{{ name }} <ItemWiki :item="item"><span /></ItemWiki></h1>
        <p>{{ item.source }}<template v-if="item.rate"> · {{ rateText(item.rate, item.approx) }}<template v-if="item.kind !== 'completion'">{{ ` ${/^[aeiou]/.test(row.unit) ? 'an' : 'a'} ${row.unit}` }}</template></template></p>
        <ItemDifficulty :item="item" />
      </div>
      <div class="ip-acts">
        <button v-if="!goal" type="button" class="btn btn-primary ip-set" @click="setGoal">Add to my plan</button>
        <template v-else>
          <span v-if="row.got" class="ip-got">Completed<template v-if="gotText"> · {{ gotText }}</template></span>
          <template v-else>
            <span class="ip-onplan">✓ On your plan</span>
            <button type="button" class="btn btn-primary" @click="setGot(item.id, true)">Mark as completed</button>
          </template>
          <!-- The rest is in the same three-dot menu the cards use -->
          <div class="po-menu ip-menu" :class="{ open: menu }">
            <button class="po-dots" type="button" aria-haspopup="menu" :aria-expanded="menu" :aria-label="`Options for ${name}`" @click.stop="menu = !menu">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" /></svg>
            </button>
            <div v-if="menu" class="po-menu-list" role="menu" :aria-label="`Options for ${name}`" @click.stop>
              <button v-if="row.got" class="po-item" role="menuitem" type="button" @click="act(() => setGot(item.id, false))">Mark as not completed</button>
              <button v-if="profile" class="po-item" role="menuitem" type="button" @click="act(() => toggleHidden(item.id))">{{ goal.hidden ? 'Show on profile' : 'Hide from profile' }}</button>
              <button class="po-item po-item-danger" role="menuitem" type="button" @click="act(removeGoal)">Remove</button>
            </div>
          </div>
        </template>
      </div>
    </header>

    <!-- Signed out with nobody chosen: a name, for the kill count and levels -->
    <div v-if="!player" class="ig ip-who"><GuideWho /></div>

    <!-- The run so far, the pace, and what that makes of the wait -->
    <dl class="ip-figs">
      <div>
        <dt>{{ row.odds ? 'Chance by now' : item.kind === 'completion' ? 'Beaten' : 'Done so far' }}</dt>
        <dd v-if="row.odds">{{ row.odds.chance == null ? '–' : percentText(row.odds.chance) }}</dd>
        <dd v-else>{{ row.kills == null ? '–' : item.kind === 'completion' ? times(row.kills) : count(row.kills) }}</dd>
        <small v-if="row.odds && row.kills != null">{{ count(row.kills) }} · {{ runWord(row.odds.dry).toLowerCase() }}</small>
        <small v-else-if="row.kills == null">{{ item.activity ? 'Set your player to see it' : `Type in your ${row.unit}s` }}</small>
        <label v-if="!item.activity && goal && !row.got" class="ip-input">
          <span>{{ capital(row.unit) }}s so far</span>
          <input type="number" inputmode="numeric" min="0" max="10000000" :value="goal.kills ?? ''" @change="setKills(item.id, $event.target.value)" />
        </label>
      </div>
      <template v-if="paced">
        <div>
          <dt>Your pace</dt>
          <dd>
            <input class="ip-pace" type="number" inputmode="numeric" min="0" max="100000" :value="perWeek ? Math.max(1, Math.round(perWeek)) : ''" placeholder="–" :aria-label="`${row.unit}s a week`" @change="typePace($event.target.value)" />
            <span>{{ row.unit }}s a week</span>
          </dd>
          <small>{{ paceNote }}</small>
          <button v-if="typed && history?.perWeek" type="button" class="btn-text ip-reset" @click="typePace('')">Use my history</button>
        </div>
        <div v-for="m in milestones" :key="m.label">
          <dt>{{ m.label }}</dt>
          <dd>{{ perWeek ? etaText(m.kills, perWeek) : count(m.kills) }}</dd>
          <small>{{ perWeek ? `${m.kills.toLocaleString('en-US')} more ${row.unit}s` : 'Set a pace to see how long' }}</small>
        </div>
      </template>
    </dl>

    <section v-if="row.odds" class="ip-sec">
      <h2 class="sec-title">The odds</h2>
      <p class="ip-lead">
        Every {{ row.unit }} is a fresh roll, so the ones you have done do not make the next more likely. From today it is an even chance within {{ count(row.odds.half) }}, and 9 in 10 within {{ count(row.odds.nineTenths) }}.
        <template v-if="row.since"> You have done {{ count(row.since) }} since you set this goal.</template>
      </p>
      <ItemOddsChart :rate="item.rate" :kills="row.kills" :unit="row.unit" />
    </section>
    <p v-if="item.note" class="ip-note">{{ item.note }}</p>

    <!-- What using it takes, beside what it costs instead -->
    <div v-if="needs.length || row.price != null" class="ip-two">
      <section v-if="needs.length" class="ip-sec">
        <h2 class="sec-title">To use it</h2>
        <ul class="ip-needs">
          <li v-for="n in needs" :key="n.skill" :class="{ met: n.have != null && n.have >= n.level }">
            <b>{{ n.level }} {{ n.skill }}</b>
            <span>{{ n.have == null ? '' : n.have >= n.level ? 'You have it' : `You are ${n.have}` }}</span>
          </li>
        </ul>
        <ItemTraining v-if="wanted.length" :needs="wanted" :xp="playerXp" />
        <p v-if="needsNote(item)" class="ip-note">{{ needsNote(item) }}</p>
      </section>

      <section v-if="row.price != null" class="ip-sec">
        <h2 class="sec-title">Or buy it</h2>
        <ItemPriceHistory v-if="row.slug" :slug="row.slug" :name="name" :price="row.price" />
        <p v-else class="ip-price"><b>{{ gpText(row.price) }} gp</b> on the Grand Exchange now</p>
        <RouterLink v-if="row.slug" class="ip-more" :to="{ name: 'item', params: { slug: row.slug } }">More on the item page <span aria-hidden="true">→</span></RouterLink>
      </section>
    </div>

    <p class="ig-fine ip-source">Drop rates are from the OSRS Wiki. Counts come from the OSRS hiscores, which leave out very low scores.<template v-if="item.approx"> Raid odds are worked out from the wiki's figures and shown as "about".</template></p>
  </div>
</template>

<script setup>
import '@/assets/css/requirements.css'
import '@/assets/css/guides.css'
import '@/assets/css/item-goals.css'
import '@/assets/css/planner.css'
import '@/assets/css/item-goal.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GuideWho from '@/components/guides/GuideWho.vue'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import ItemOddsChart from '@/components/itemgoals/ItemOddsChart.vue'
import ItemPriceHistory from '@/components/itemgoals/ItemPriceHistory.vue'
import ItemTraining from '@/components/itemgoals/ItemTraining.vue'
import ItemPicture from '@/components/ItemPicture.vue'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import { useItemGoals } from '@/composables/useItemGoals'
import { useMyItemGoals } from '@/composables/useMyItemGoals'
import { playersApi } from '@/api/players'
import { itemGoalById } from '@/data/itemGoals'
import { gpText } from '@/utils/geFormat'
import { activityScore, etaText, itemGoalRows, percentText, rateText, runWord, weeklyPace } from '@/utils/itemGoals'
import { itemNeeds, needsNote } from '@/utils/itemNeeds'
import { setPageMeta } from '@/utils/pageMeta'

// One item goal on its own page: the chance so far, how long the rest is likely to take at your pace, what using it takes and what it costs instead.
const route = useRoute()
const router = useRouter()
// Opened from the planner's search: the way back is to that list, as it was left.
const fromSearch = !!window.history.state?.fromSearch
const { add } = useItemGoals()
const { goals, tracker, activities, prices, levels, profile, remove, setGot, setKills, setPace, toggleHidden } = useMyItemGoals()
const player = computed(() => tracker.player.value)

const item = computed(() => itemGoalById(route.params.item))
watch(
  item,
  (it) => {
    if (!it) return router.replace({ name: 'planner' })
    setPageMeta({ title: `${(it.label || it.name).replace(' (uncharged)', '')} goal | TickGains`, description: `Your odds, pace and what it takes for ${it.name}.`, path: `/planner/item/${it.id}`, noindex: true })
  },
  { immediate: true },
)

const goal = computed(() => goals.value.find((g) => g.id === item.value?.id) || null)
// The page works for an item that is not a goal yet, with nothing saved against it.
const row = computed(() => itemGoalRows([goal.value || { id: item.value?.id, startKc: null, kills: null }], { activities: activities.value, prices: prices.value, hasPlayer: !!player.value })[0])
const name = computed(() => (item.value.label || item.value.name).replace(' (uncharged)', ''))
const gotText = computed(() => (goal.value?.gotAt ? new Date(goal.value.gotAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''))

const setGoal = () => add(item.value.id, item.value.activity && player.value ? activityScore(activities.value, item.value.activity) : null, 'item-page')
// The menu closes on a choice, a click anywhere else or Escape.
const menu = ref(false)
function act(run) {
  menu.value = false
  run()
}
const closeMenu = () => (menu.value = false)
const onKey = (e) => e.key === 'Escape' && closeMenu()
onMounted(() => {
  document.addEventListener('click', closeMenu)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenu)
  document.removeEventListener('keydown', onKey)
})
function removeGoal() {
  remove(item.value.id)
  router.push({ name: 'planner' })
}

// The pace, from the kill count's history unless one has been typed in.
const history = ref(null)
watch(
  [() => player.value?.id, () => item.value?.activity],
  async ([id, activity]) => {
    history.value = null
    if (!id || !activity) return
    try {
      const res = await playersApi.activityHistory(id, activity)
      if (player.value?.id === id && item.value?.activity === activity) history.value = weeklyPace(res?.points)
    } catch {
      /* a pace can still be typed */
    }
  },
  { immediate: true },
)
// (kept on the goal; for an item that is not one yet, only for this visit)
const visitPace = ref(null)
watch(item, () => (visitPace.value = null))
const typed = computed(() => goal.value?.pace || visitPace.value)
const perWeek = computed(() => typed.value || history.value?.perWeek || 0)
function typePace(value) {
  if (goal.value) setPace(item.value.id, value)
  else visitPace.value = Math.max(0, Math.floor(Number(value))) || null
}
const paceNote = computed(() => {
  if (typed.value) return 'Your own figure'
  if (history.value?.perWeek) return `From your last ${history.value.days} days`
  if (history.value) return `No ${row.value.unit}s in the last ${history.value.days} days. Type a pace.`
  return item.value.activity && !player.value ? 'Type a pace, or set your player' : 'Type how many you do'
})

// A pace only means something for a drop still being gone after.
const paced = computed(() => !!row.value.odds && !row.value.got)
const milestones = computed(() => [
  { label: 'Even chance in', kills: row.value.odds?.half },
  { label: '9 in 10 chance in', kills: row.value.odds?.nineTenths },
])

const needs = computed(() => itemNeeds(item.value).map((n) => ({ ...n, have: levels.value ? levels.value[n.skill] || 1 : null })))
// The ones to train: those the player is short of, or all of them when nobody is chosen.
const wanted = computed(() => needs.value.filter((n) => n.have == null || n.have < n.level))
const playerXp = computed(() => {
  const skills = player.value?.latest?.skills
  return skills ? Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, v.xp])) : null
})

const plural = (n, unit) => `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`
const count = (n) => plural(n, row.value.unit)
const capital = (word) => word[0].toUpperCase() + word.slice(1)
const times = (n) => (n ? plural(n, 'time') : 'Not yet')
</script>
