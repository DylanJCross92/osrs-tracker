<template>
  <li class="ig-row" :class="{ 'is-got': row.got }">
    <span class="ig-pic"><ItemWiki :item="row.item" picture><ItemPicture :icon="row.iconFile" :name="row.item.name" :size="52" width="48" height="44" loading="lazy" /></ItemWiki></span>

    <div class="ig-main">
      <p class="ig-name">
        <ItemWiki :item="row.item"><RouterLink v-if="to" class="iw-go" :to="to">{{ (row.item.label || row.item.name).replace(' (uncharged)', '') }}</RouterLink><span v-else>{{ (row.item.label || row.item.name).replace(' (uncharged)', '') }}</span></ItemWiki>
        <ItemDifficulty v-if="!row.got" :item="row.item" />
        <span v-if="row.got" class="ig-gotflag">Completed<template v-if="gotText"> · {{ gotText }}</template></span>
      </p>
      <p class="ig-source">{{ row.item.source }}<template v-if="row.item.rate"> · {{ rateText(row.item.rate, row.item.approx) }}<template v-if="row.item.kind !== 'completion'"> a {{ row.unit }}</template></template></p>

      <!-- A drop: how likely it is to have come by now -->
      <template v-if="!row.got && row.odds">
        <div class="ig-chance">
          <span class="ig-bar" role="img" :aria-label="row.odds.chance == null ? '' : `${percentText(row.odds.chance)} chance of having had it by now`"><i :style="{ width: `${Math.round((row.odds.chance || 0) * 100)}%` }" /></span>
          <b v-if="row.odds.chance != null">{{ percentText(row.odds.chance) }}</b>
        </div>
        <p v-if="row.kills != null" class="ig-line">
          <b>{{ row.kills.toLocaleString('en-US') }}</b> {{ row.unit }}{{ row.kills === 1 ? '' : 's' }}{{ row.item.activity ? '' : ' typed in' }}<template v-if="row.since != null"> · <b>{{ row.since.toLocaleString('en-US') }}</b> since you set this goal</template>
          · {{ runWord(row.odds.dry).toLowerCase() }}<template v-if="row.odds.dry >= 0.1"> ({{ row.odds.dry.toFixed(1) }}x the drop rate)</template>
        </p>
        <p v-else class="ig-line">{{ row.item.activity ? `Set your player to see your own ${row.unit}s.` : `Type in your ${row.unit}s to see how it is going.` }}</p>
      </template>

      <!-- A challenge, or a drop with no single rate -->
      <p v-else-if="!row.got && row.kills != null" class="ig-line"><b>{{ row.kills.toLocaleString('en-US') }}</b> {{ row.item.kind === 'completion' ? (row.kills === 1 ? 'time beaten' : 'times beaten') : `${row.unit}s done` }}<template v-if="row.item.kind === 'completion' && !row.kills"> · not beaten yet</template></p>
      <p v-else-if="!row.got && row.item.activity" class="ig-line">Set your player to see your own count.</p>
    </div>

    <div class="ig-side">
      <p v-if="row.price != null" class="ig-price">
        <small>Buy it for</small>
        <b v-if="!row.slug">{{ gpText(row.price) }} gp</b>
        <RouterLink v-else :to="{ name: 'item', params: { slug: row.slug } }" title="See its price history">{{ gpText(row.price) }} gp</RouterLink>
      </p>
      <p v-else class="ig-price"><small>Not tradeable</small></p>
    </div>
  </li>
</template>

<script setup>
import ItemPicture from '@/components/ItemPicture.vue'
import { computed } from 'vue'
import { gpText } from '@/utils/geFormat'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import { percentText, rateText, runWord } from '@/utils/itemGoals'

// One item goal on a profile's Goals tab: its picture, where it drops and the odds, how the run is going, and the price to buy it instead.
// (My plan shows the same goal as a card with its buttons: ItemGoalCard.vue.)
const props = defineProps({
  row: { type: Object, required: true },
  // Where the name leads (the owner's profile: their own goal on My plan).
  to: { type: Object, default: null },
})
const gotText = computed(() => (props.row.goal.gotAt ? new Date(props.row.goal.gotAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''))
</script>
