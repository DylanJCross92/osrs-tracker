<template>
  <section id="items" class="ig" aria-labelledby="ig-h">
    <header class="ig-sec-head">
      <h2 id="ig-h" class="sec-title">Items you're chasing <span v-if="chasing.length">({{ chasing.length }})</span></h2>
      <RouterLink class="btn btn-ghost" :to="{ name: 'plannerNew', query: { type: 'items' } }">Add an item</RouterLink>
    </header>

    <!-- Signed in with a profile: the switch for showing the list on it. Not signed in with nobody chosen: the name box, for kill counts. -->
    <div v-if="mine" class="ig-who">
      <label class="ig-share-box">
        <input type="checkbox" :checked="onProfile" :disabled="shareBusy" @change="setOnProfile($event.target.checked)" />
        <span><b>Show on my profile</b><small>{{ onProfile ? 'Visitors see this list on your Goals tab, with the odds from your kill counts.' : 'Put this list on your Goals tab, with the odds from your kill counts.' }}</small></span>
      </label>
      <p v-if="shareError" class="auth-error ig-who-error" role="alert">{{ shareError }}</p>
    </div>
    <GuideWho v-else-if="!tracker.player.value" />

    <ul v-if="chasing.length" class="ig-list">
      <ItemGoalRow v-for="r in chasing" :key="r.item.id" :row="r" :levels="levels" @got="setGot(r.item.id, true)" @remove="remove(r.item.id)" @kills="(v) => setKills(r.item.id, v)" />
    </ul>
    <p v-else class="ig-empty">{{ gotRows.length ? 'Everything on your list is done. Add the next one.' : 'No items yet. Add a rare drop to see your odds and its price.' }}</p>
    <p v-if="chasing.length > 1 && buyAll" class="ig-total">Buying all {{ chasing.length }} would cost about <b>{{ gpText(buyAll) }} gp</b> at today's Grand Exchange prices.</p>

    <template v-if="gotRows.length">
      <h3 class="ig-got-h">Got ({{ gotRows.length }})</h3>
      <ul class="ig-list">
        <ItemGoalRow v-for="r in gotRows" :key="r.item.id" :row="r" @undo="setGot(r.item.id, false)" @remove="remove(r.item.id)" />
      </ul>
    </template>

    <p v-if="rows.length" class="ig-fine ig-source-note">Drop rates are from the OSRS Wiki. Kill counts come from the OSRS hiscores, which leave out very low scores. Raid odds are worked out from the wiki's figures and shown as "about".</p>
  </section>
</template>

<script setup>
import '@/assets/css/requirements.css'
import '@/assets/css/guides.css'
import '@/assets/css/item-goals.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GuideWho from '@/components/guides/GuideWho.vue'
import ItemGoalRow from '@/components/itemgoals/ItemGoalRow.vue'
import { ITEM_GOALS } from '@/data/itemGoals'
import { useItemGoals } from '@/composables/useItemGoals'
import { usePlayerActivities } from '@/composables/usePlayerActivities'
import { useAuth } from '@/composables/useAuth'
import { geApi } from '@/api/ge'
import { goalsApi } from '@/api/goals'
import { gpText } from '@/utils/geFormat'
import { itemGoalRows } from '@/utils/itemGoals'
import { track } from '@/utils/analytics'

// The items half of "My plan": each with its odds from the chosen player's kill count and today's price, and the ones already got.
const { goals, remove, setGot, setKills } = useItemGoals()
const { selectedProfile, loggedIn } = useAuth()
const { tracker, activities } = usePlayerActivities()

const levels = computed(() => {
  const skills = tracker.player.value?.latest?.skills
  return skills ? Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, v.level])) : null
})

const prices = ref({})
onMounted(async () => {
  try {
    const res = await geApi.prices(ITEM_GOALS.map((i) => i.name))
    prices.value = res?.prices || {}
  } catch {
    /* prices are an extra */
  }
})

const rows = computed(() => itemGoalRows(goals.value, { activities: activities.value, prices: prices.value, hasPlayer: !!tracker.player.value }))
const chasing = computed(() => rows.value.filter((r) => !r.got))
const gotRows = computed(() => rows.value.filter((r) => r.got))
const buyAll = computed(() => {
  const priced = chasing.value.filter((r) => r.price != null)
  return priced.length === chasing.value.length ? priced.reduce((s, r) => s + r.price, 0) : 0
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
const push = () =>
  goalsApi.setItemGoals(mine.value, { show: true, goals: goals.value }).catch(() => {
    shareError.value = 'Your latest change did not reach your profile yet. It goes up with the next one.'
  })
watch(
  goals,
  () => {
    if (!onProfile.value || !mine.value) return
    clearTimeout(pushTimer)
    pushTimer = setTimeout(push, 800)
  },
  { deep: true },
)
// Items are added on the start page, so what is here is sent up again when the switch turns out to be on.
watch(onProfile, (on, was) => on && !was && !shareBusy.value && push())
onBeforeUnmount(() => clearTimeout(pushTimer))
</script>
