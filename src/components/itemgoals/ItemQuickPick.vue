<template>
  <div class="iqp">
    <p class="iqp-h">Popular items</p>
    <ul class="iqp-grid">
      <li v-for="i in items" :key="i.id">
        <button type="button" :class="{ on: has(i.id) }" :aria-pressed="has(i.id)" :aria-label="`${has(i.id) ? 'Stop chasing' : 'Chase'} ${i.name}`" @click="toggle(i)">
          <img :src="i.image" alt="" width="48" height="44" loading="lazy" referrerpolicy="no-referrer" />
          <span class="iqp-text"><b>{{ i.label }}</b><small>{{ i.source }}</small><ItemDifficulty :item="i" /></span>
          <span class="iqp-mark" aria-hidden="true">{{ has(i.id) ? '✓' : '+' }}</span>
        </button>
      </li>
    </ul>
    <p class="iqp-foot">
      <RouterLink class="btn btn-primary" :to="{ name: 'itemGoals' }" @click="$emit('open')">{{ count ? `Open my ${count} item goal${count === 1 ? '' : 's'}` : 'Browse all items' }} <span aria-hidden="true">→</span></RouterLink>
      <small>Your odds come from your kill count, with the price to buy it.</small>
    </p>
  </div>
</template>

<script setup>
import '@/assets/css/item-goals.css'
import { computed } from 'vue'
import { itemGoalById } from '@/data/itemGoals'
import { useItemGoals } from '@/composables/useItemGoals'
import { itemImage } from '@/utils/geFormat'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'

// A few of the items people chase most, to start a goal in one tap (the Smart Planner and the new plan page). The full list, with search, is the item goals page.
defineEmits(['open'])
const POPULAR = ['twisted-bow', 'scythe-of-vitur', 'tumekens-shadow', 'bandos-chestplate', 'armadyl-crossbow', 'tanzanite-fang', 'fire-cape', 'infernal-cape']
const { goals, has, add, remove } = useItemGoals()
const items = computed(() =>
  POPULAR.map(itemGoalById)
    .filter(Boolean)
    .map((i) => ({ ...i, label: i.name.replace(' (uncharged)', ''), image: itemImage(i.icon || '', i.name) })),
)
const count = computed(() => goals.value.length)
function toggle(item) {
  if (has(item.id)) remove(item.id)
  else add(item.id, null, 'quick_pick')
}
</script>
