<template>
  <div class="ig planner">
    <PlannerTabs />
    <header class="ig-head">
      <h1>Item <span class="gd-accent">goals</span></h1>
      <p class="calc-lead">Pick the items you are chasing. See how likely you are to have had each one by now from your own kill count, how dry the run has been, and what it would cost to just buy it.</p>

      <!-- Signed in with a profile: the player is the one already selected (the player bar says who and has Change), so only the switch for showing the list on the profile. -->
      <div v-if="mine" class="ig-who">
        <label class="ig-share-box">
          <input type="checkbox" :checked="onProfile" :disabled="shareBusy" @change="setOnProfile($event.target.checked)" />
          <span><b>Show on my profile</b><small>{{ onProfile ? 'Visitors see this list on your Goals tab, with the odds from your kill counts.' : 'Put this list on your Goals tab, with the odds from your kill counts.' }}</small></span>
        </label>
        <p v-if="shareError" class="auth-error ig-who-error" role="alert">{{ shareError }}</p>
      </div>
      <!-- Not signed in: the player bar under the menu already says who (and has Change); the name box is only here until someone is chosen -->
      <GuideWho v-else-if="!tracker.player.value" />
    </header>

    <!-- The items being chased -->
    <section v-if="chasing.length || gotRows.length" aria-labelledby="ig-chasing">
      <h2 id="ig-chasing" class="sec-title">Chasing <span>{{ chasing.length }}</span></h2>
      <ul v-if="chasing.length" class="ig-list">
        <ItemGoalRow v-for="r in chasing" :key="r.item.id" :row="r" @got="setGot(r.item.id, true)" @remove="remove(r.item.id)" @kills="(v) => setKills(r.item.id, v)" />
      </ul>
      <p v-else class="ig-empty">Everything on your list is done. Pick the next one below.</p>
      <p v-if="chasing.length > 1 && buyAll" class="ig-total">Buying all {{ chasing.length }} would cost about <b>{{ gpText(buyAll) }} gp</b> at today's Grand Exchange prices.</p>
    </section>

    <section v-if="gotRows.length" aria-labelledby="ig-got">
      <h2 id="ig-got" class="sec-title">Got <span>{{ gotRows.length }}</span></h2>
      <ul class="ig-list">
        <ItemGoalRow v-for="r in gotRows" :key="r.item.id" :row="r" @undo="setGot(r.item.id, false)" @remove="remove(r.item.id)" />
      </ul>
    </section>

    <!-- Pick more -->
    <section aria-labelledby="ig-add">
      <h2 id="ig-add" class="sec-title">{{ chasing.length || gotRows.length ? 'Add an item' : 'Pick your first item' }}</h2>
      <form class="gv-filters ig-filters" role="search" @submit.prevent>
        <label class="gv-search">
          <span class="gv-sr">Search items</span>
          <input v-model.trim="q" type="search" placeholder="Search items or bosses" autocomplete="off" />
        </label>
        <div class="ig-groups" role="group" aria-label="Where it drops">
          <button type="button" :class="{ on: !group }" :aria-pressed="!group" @click="group = ''">All</button>
          <button v-for="g in ITEM_GROUPS" :key="g" type="button" :class="{ on: group === g }" :aria-pressed="group === g" @click="group = g">{{ g }}</button>
        </div>
      </form>
      <ul v-if="choices.length" class="ig-pick">
        <li v-for="c in choices" :key="c.id">
          <span class="ig-pic" aria-hidden="true"><img :src="c.image" alt="" width="48" height="44" loading="lazy" referrerpolicy="no-referrer" /></span>
          <span class="ig-pick-main">
            <b>{{ c.name.replace(' (uncharged)', '') }}</b>
            <small>{{ c.source }}<template v-if="c.rate"> · {{ rateText(c.rate, c.approx) }}</template></small>
            <ItemDifficulty :item="c" />
          </span>
          <button type="button" class="btn btn-ghost ig-add" :aria-label="`Add ${c.name} to your goals`" @click="addGoal(c)">Add</button>
        </li>
      </ul>
      <p v-else class="ig-empty">Nothing matches. Use the box at the bottom to suggest it.</p>
    </section>

    <ItemGoalSuggest />
    <p class="ig-fine ig-source-note">Drop rates are from the OSRS Wiki. Kill counts come from the OSRS hiscores, which leave out very low scores. Raid odds are worked out from the wiki's figures and shown as "about".</p>
  </div>
</template>

<script setup>
import '@/assets/css/requirements.css'
import '@/assets/css/guides.css'
import '@/assets/css/item-goals.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import GuideWho from '@/components/guides/GuideWho.vue'
import ItemGoalRow from '@/components/itemgoals/ItemGoalRow.vue'
import ItemGoalSuggest from '@/components/itemgoals/ItemGoalSuggest.vue'
import { ITEM_GOALS, ITEM_GROUPS, itemGoalById } from '@/data/itemGoals'
import { useItemGoals } from '@/composables/useItemGoals'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { playersApi } from '@/api/players'
import { geApi } from '@/api/ge'
import { goalsApi } from '@/api/goals'
import { useAuth } from '@/composables/useAuth'
import PlannerTabs from '@/components/planner/PlannerTabs.vue'
import { gpText, itemImage } from '@/utils/geFormat'
import { itemGoalRows, killsFor, rateText } from '@/utils/itemGoals'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'

const { goals, has, add, remove, setGot, setKills } = useItemGoals()
const { selectedProfile, loggedIn } = useAuth()
const tracker = useTrackerPlayer()

// The player's kill counts (boss, raid and minigame scores from the hiscores), and today's price of every item that has one.
const activities = ref([])
const prices = ref({})
const priceKey = (name) => name.toLowerCase()

watch(
  () => tracker.player.value?.id,
  async (id) => {
    activities.value = []
    if (!id) return
    try {
      const res = await playersApi.activities(id)
      if (tracker.player.value?.id === id) activities.value = res?.items || []
    } catch {
      /* the goals still work, without kill counts */
    }
  },
  { immediate: true },
)

onMounted(async () => {
  setPageMeta({
    title: 'OSRS Item Goals: Drop Rates, Odds and Prices',
    description: 'Pick the OSRS items you are chasing (Twisted bow, Scythe, Bandos, Fire cape and more) and see your odds from your own kill count, how dry you are, and the price to buy them.',
    path: '/planner/items',
  })
  try {
    const res = await geApi.prices(ITEM_GOALS.map((i) => i.name))
    prices.value = res?.prices || {}
  } catch {
    /* prices are an extra */
  }
})

const imageOf = (item) => itemImage(prices.value[priceKey(item.name)]?.[3] || item.icon || '', item.name)

const haveKills = computed(() => !!tracker.player.value && activities.value !== null)

const rows = computed(() => itemGoalRows(goals.value, { activities: activities.value, prices: prices.value, hasPlayer: !!tracker.player.value }))
const chasing = computed(() => rows.value.filter((r) => !r.got))
const gotRows = computed(() => rows.value.filter((r) => r.got))
const buyAll = computed(() => {
  const priced = chasing.value.filter((r) => r.price != null)
  return priced.length === chasing.value.length ? priced.reduce((s, r) => s + r.price, 0) : 0
})

// The picker: everything not already a goal, narrowed by the search and the where-it-drops buttons.
const q = ref('')
const group = ref('')
const choices = computed(() => {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
  return ITEM_GOALS.filter((i) => !has(i.id) && (!group.value || i.group === group.value) && words.every((w) => `${i.name} ${i.source} ${i.group}`.toLowerCase().includes(w))).map((i) => ({ ...i, image: imageOf(i) }))
})

// Showing the list on the profile this account owns (the one picked as "you"). The switch is kept on the profile itself, so it is read from there, and
// while it is on every change here is sent up a moment later.
const mine = computed(() => (loggedIn.value ? selectedProfile.value?.username || '' : ''))
const onProfile = ref(false)
const shareBusy = ref(false)
const shareError = ref('')
watch(
  mine,
  async (name) => {
    onProfile.value = false
    shareError.value = ''
    if (!name) return
    try {
      const res = await goalsApi.itemGoals(name)
      if (mine.value === name) onProfile.value = !!res?.show
    } catch {
      /* the switch stays off */
    }
  },
  { immediate: true },
)
async function setOnProfile(on) {
  if (!mine.value) return
  shareBusy.value = true
  shareError.value = ''
  try {
    const res = await goalsApi.setItemGoals(mine.value, { show: on, goals: goals.value })
    onProfile.value = !!res?.show
    track(on ? 'item_goals_profile_on' : 'item_goals_profile_off')
  } catch (err) {
    onProfile.value = !on
    shareError.value = err?.message || 'Could not change that. Please try again.'
  } finally {
    shareBusy.value = false
  }
}
let pushTimer = 0
watch(
  goals,
  () => {
    if (!onProfile.value || !mine.value) return
    clearTimeout(pushTimer)
    pushTimer = setTimeout(() => {
      goalsApi.setItemGoals(mine.value, { show: true, goals: goals.value }).catch(() => {
        shareError.value = 'Your latest change did not reach your profile yet. It goes up with the next one.'
      })
    }, 800)
  },
  { deep: true },
)
onBeforeUnmount(() => clearTimeout(pushTimer))

function addGoal(item) {
  // The kill count now, so the page can say how many kills have gone into the goal since it was set.
  const now = item.activity && haveKills.value ? killsFor({}, item, activities.value) : null
  add(item.id, now, 'item_goals')
}
</script>
