<template>
  <section v-if="show" class="pg-block pig" aria-labelledby="pig-h">
    <h3 id="pig-h" class="sec-title">{{ isOwner ? 'Your item goals' : `${displayName}'s item goals` }} <span>{{ rows.length }}</span></h3>
    <ul class="ig-list">
      <ItemGoalRow v-for="r in rows" :key="r.item.id" :row="r" :to="isOwner ? itemGoalTo(r.item) : null" readonly />
    </ul>
    <RouterLink v-if="isOwner" class="btn-text pig-manage" :to="{ name: 'planner', hash: '#items' }">Change your item goals <span aria-hidden="true">→</span></RouterLink>
  </section>
  <p v-else-if="isOwner && loaded" class="pig-prompt">Chasing a Twisted bow or a Bandos chestplate? <RouterLink :to="{ name: 'plannerNew', query: { type: 'items' } }">Track the odds and show them here</RouterLink>.</p>
</template>

<script setup>
import '@/assets/css/item-goals.css'
import { computed, ref, watch } from 'vue'
import ItemGoalRow from '@/components/itemgoals/ItemGoalRow.vue'
import { goalsApi } from '@/api/goals'
import { playersApi } from '@/api/players'
import { geApi } from '@/api/ge'
import { ITEM_GOALS } from '@/data/itemGoals'
import { itemGoalRows } from '@/utils/itemGoals'
import { itemGoalTo } from '@/utils/itemWiki'

// The items the profile's owner is going after, on the Goals tab, when they have turned that on: odds from the player's own kill counts. Shown the
// same way as on the item goals page, without the buttons.
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, default: '' },
  playerId: { type: [Number, String], default: null },
  isOwner: { type: Boolean, default: false },
})

const loaded = ref(false)
const state = ref({ show: false, goals: [] })
const activities = ref([])
const prices = ref({})

watch(
  () => props.username,
  async (name) => {
    loaded.value = false
    state.value = { show: false, goals: [] }
    if (!name) return
    try {
      const res = await goalsApi.itemGoals(name)
      if (props.username !== name) return
      state.value = { show: !!res?.show, goals: res?.goals || [] }
    } catch {
      /* the section is simply left out */
    }
    loaded.value = true
    if (!state.value.show || !state.value.goals.length) return
    // The kill counts and prices are extras: the list shows without them.
    const [acts, pr] = await Promise.allSettled([props.playerId ? playersApi.activities(props.playerId) : Promise.resolve(null), geApi.prices(ITEM_GOALS.map((i) => i.name))])
    if (props.username !== name) return
    activities.value = acts.status === 'fulfilled' ? acts.value?.items || [] : []
    prices.value = pr.status === 'fulfilled' ? pr.value?.prices || {} : {}
  },
  { immediate: true },
)

const rows = computed(() => itemGoalRows(state.value.goals, { activities: activities.value, prices: prices.value, hasPlayer: !!props.playerId }).sort((a, b) => Number(a.got) - Number(b.got)))
const show = computed(() => state.value.show && rows.value.length > 0)
</script>
