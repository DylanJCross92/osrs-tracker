<template>
  <li :id="`item-${row.item.id}`" class="ig-row" :class="{ 'is-got': row.got }">
    <span class="ig-pic"><ItemWiki :item="row.item" picture><img :src="row.image" alt="" width="48" height="44" loading="lazy" referrerpolicy="no-referrer" /></ItemWiki></span>

    <div class="ig-main">
      <p class="ig-name">
        <ItemWiki :item="row.item"><RouterLink v-if="to" class="iw-go" :to="to">{{ row.item.name.replace(' (uncharged)', '') }}</RouterLink><span v-else>{{ row.item.name.replace(' (uncharged)', '') }}</span></ItemWiki>
        <ItemDifficulty v-if="!row.got" :item="row.item" />
        <span v-if="row.got" class="ig-gotflag">Got it<template v-if="readonly && gotText"> · {{ gotText }}</template></span>
      </p>
      <p class="ig-source">{{ row.item.source }}<template v-if="row.item.rate"> · {{ rateText(row.item.rate, row.item.approx) }}<template v-if="row.item.kind !== 'completion'"> a {{ row.unit }}</template></template></p>

      <p v-if="short.length" class="ig-line ig-need">{{ needsText(row.item, short) }} (you're {{ short.map((n) => levels[n.skill]).join(', ') }}). <RouterLink :to="{ name: 'plannerNew', query: { q: needsQuery(short) } }">Plan the training <span aria-hidden="true">→</span></RouterLink></p>
      <p v-else-if="!row.got && !levels && !readonly && needsText(row.item)" class="ig-line ig-fine">{{ needsText(row.item) }}.</p>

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
        <p v-else class="ig-line">{{ row.item.activity ? `Set your player to see your own ${row.unit}s.` : 'Type in your kills to see how it is going.' }}</p>
        <p v-if="!readonly" class="ig-line ig-fine">A 50% chance by {{ row.odds.half.toLocaleString('en-US') }} {{ row.unit }}s and 90% by {{ row.odds.nineTenths.toLocaleString('en-US') }}. Every {{ row.unit }} is a fresh roll, so nobody is ever due.</p>
      </template>

      <!-- A challenge, or a drop with no single rate -->
      <p v-else-if="!row.got && row.kills != null" class="ig-line"><b>{{ row.kills.toLocaleString('en-US') }}</b> {{ row.item.kind === 'completion' ? (row.kills === 1 ? 'time beaten' : 'times beaten') : `${row.unit}s done` }}<template v-if="row.item.kind === 'completion' && !row.kills"> · not beaten yet</template></p>
      <p v-else-if="!row.got && row.item.activity" class="ig-line">Set your player to see your own count.</p>

      <p v-if="!readonly && !row.got && row.item.note" class="ig-line ig-fine">{{ row.item.note }}</p>

      <label v-if="!readonly && !row.got && !row.item.activity" class="ig-kills">
        <span>Kills so far</span>
        <input type="number" inputmode="numeric" min="0" max="10000000" :value="row.goal.kills ?? ''" @change="$emit('kills', $event.target.value)" />
      </label>
    </div>

    <div class="ig-side">
      <p v-if="row.price != null" class="ig-price">
        <small>Buy it for</small>
        <b v-if="!row.slug">{{ gpText(row.price) }} gp</b>
        <RouterLink v-else :to="{ name: 'item', params: { slug: row.slug } }" title="See its price history">{{ gpText(row.price) }} gp</RouterLink>
      </p>
      <p v-else class="ig-price"><small>Not tradeable</small></p>
      <div v-if="!readonly" class="ig-acts">
        <button v-if="!row.got" type="button" class="btn btn-primary ig-got" @click="$emit('got')">I got it</button>
        <button v-else type="button" class="btn-text" @click="$emit('undo')">Not yet</button>
        <button type="button" class="btn-text ig-remove" :aria-label="`Stop tracking ${row.item.name}`" @click="$emit('remove')">Remove</button>
      </div>
    </div>
  </li>
</template>

<script setup>
import { computed } from 'vue'
import { gpText } from '@/utils/geFormat'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import { percentText, rateText, runWord } from '@/utils/itemGoals'
import { itemNeeds, needsQuery, needsText } from '@/utils/itemNeeds'

// One item being chased: its picture, where it drops and the odds, how the run is going, and the price to buy it instead.
const props = defineProps({
  row: { type: Object, required: true },
  // On someone's profile: the same row without the buttons, the kills box and the long notes.
  readonly: { type: Boolean, default: false },
  // Where the name leads, when the row is not already the item's own goal (the owner's profile).
  to: { type: Object, default: null },
  // The chosen player's levels ({ Attack: 50 }), to say what using it still takes.
  levels: { type: Object, default: null },
})
const short = computed(() => (props.readonly || props.row.got || !props.levels ? [] : itemNeeds(props.row.item).filter((n) => (props.levels[n.skill] || 1) < n.level)))
const gotText = computed(() => (props.row.goal.gotAt ? new Date(props.row.goal.gotAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''))
defineEmits(['got', 'undo', 'remove', 'kills'])
</script>
