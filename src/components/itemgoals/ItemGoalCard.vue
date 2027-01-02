<template>
  <li :id="`item-${row.item.id}`" class="mc is-item" :class="{ 'is-done': row.got }">
    <!-- (/planner/items and links to "your item goals" land on the first one) -->
    <span v-if="anchor" id="items" class="mc-anchor" />
    <!-- Laid out as a plan card is (top, one line, the figures, the foot), so it is no taller than one -->
    <div class="mc-top">
      <!-- The picture, ringed by the chance of having had it by now -->
      <span class="mc-ring is-pic" :style="{ '--p': ringPct }">
        <ItemWiki :item="row.item" picture><RouterLink class="iw-go" :to="itemGoalTo(row.item)" tabindex="-1" aria-hidden="true"><ItemPicture :icon="row.iconFile" :name="row.item.name" :size="40" width="40" height="40" loading="lazy" /></RouterLink></ItemWiki>
      </span>
      <div class="mc-title">
        <span class="mc-kind"><PlanKindIcon kind="items" :size="11" />Item goal<span v-if="canShare && row.goal.hidden" class="mc-hidden">· Hidden</span></span>
        <!-- (the name's link covers the card; the arrow after it is the wiki's) -->
        <h3><RouterLink class="mc-open" :to="itemGoalTo(row.item)">{{ name }}</RouterLink><ItemWiki :item="row.item"><span /></ItemWiki></h3>
        <p class="mc-one" :title="row.item.source">{{ row.item.source }}</p>
      </div>
      <div class="po-menu" :class="{ open }">
        <button class="po-dots" type="button" aria-haspopup="menu" :aria-expanded="open" :aria-label="`Options for ${name}`" @click.stop="$emit('menu')">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" /></svg>
        </button>
        <div v-if="open" class="po-menu-list" role="menu" :aria-label="`Options for ${name}`" @click.stop>
          <button class="po-item" role="menuitem" type="button" @click="act(row.got ? 'undo' : 'got')">{{ row.got ? 'Mark as not completed' : 'Mark as completed' }}</button>
          <button v-if="canShare" class="po-item" role="menuitem" type="button" @click="act('hide')">{{ row.goal.hidden ? 'Show on profile' : 'Hide from profile' }}</button>
          <button class="po-item po-item-danger" role="menuitem" type="button" @click="act('remove')">Remove</button>
        </div>
      </div>
    </div>

    <div class="mc-mid">
      <ItemDifficulty v-if="!row.got" :item="row.item" />
      <!-- A monster the hiscores do not count: the kills are typed in -->
      <label v-if="!row.got && !row.item.activity" class="mc-kills">
        <span>{{ row.unit[0].toUpperCase() + row.unit.slice(1) }}s</span>
        <input type="number" inputmode="numeric" min="0" max="10000000" :value="row.goal.kills ?? ''" @change="$emit('kills', $event.target.value)" />
      </label>
    </div>

    <div class="mc-figs">
      <p>
        <b>{{ headline }}</b>
        <small class="mc-one" :title="under">{{ under }}</small>
      </p>
      <p class="mc-gp">
        <template v-if="row.price != null">
          <RouterLink v-if="row.slug" class="mc-price" :to="{ name: 'item', params: { slug: row.slug } }" title="See its price history">{{ gpText(row.price) }} gp</RouterLink>
          <b v-else>{{ gpText(row.price) }} gp</b>
          <small>to buy it</small>
        </template>
        <small v-else>Not tradeable</small>
      </p>
    </div>

    <div class="mc-foot">
      <span v-if="row.got" class="mc-finished">Completed<template v-if="gotText"> · {{ gotText }}</template></span>
      <template v-else>
        <button type="button" class="btn btn-ghost mc-got" @click="$emit('got')">Mark as completed</button>
        <!-- What using it still takes: a short link to plan it -->
        <RouterLink v-if="short.length" class="mc-need mc-one" :to="{ name: 'plannerNew', query: { q: needsQuery(short) } }" :title="`${needsSay} Plan the training.`">Needs {{ shortText }} <span aria-hidden="true">→</span></RouterLink>
        <span v-else-if="!levels && needsSay" class="mc-need mc-one" :title="needsSay">Needs {{ neededText }}</span>
      </template>
    </div>

  </li>
</template>

<script setup>
import ItemPicture from '@/components/ItemPicture.vue'
import { computed } from 'vue'
import ItemDifficulty from '@/components/itemgoals/ItemDifficulty.vue'
import ItemWiki from '@/components/itemgoals/ItemWiki.vue'
import PlanKindIcon from '@/components/planner/PlanKindIcon.vue'
import { gpText } from '@/utils/geFormat'
import { percentText, rateText } from '@/utils/itemGoals'
import { itemNeeds, needsQuery, needsText } from '@/utils/itemNeeds'
import { itemGoalTo } from '@/utils/itemWiki'

// One item goal as a card among the plans on My plan, in the item colour: the picture and odds, the price to buy it instead, and what using it takes.
// The card opens the goal's own page (views/ItemGoalView.vue).
const props = defineProps({
  // From itemGoalRows().
  row: { type: Object, required: true },
  // The chosen player's levels ({ Attack: 50 }), or null with no player.
  levels: { type: Object, default: null },
  // Whether its menu is open.
  open: { type: Boolean, default: false },
  // The first item card, which "#items" scrolls to.
  anchor: { type: Boolean, default: false },
  // Signed in with a profile, so the goal can be hidden from it.
  canShare: { type: Boolean, default: false },
})
const emit = defineEmits(['menu', 'got', 'undo', 'remove', 'kills', 'hide'])
const act = (what) => {
  emit('menu')
  emit(what)
}

const name = computed(() => (props.row.item.label || props.row.item.name).replace(' (uncharged)', ''))
// "1 in 381", "about 1 in 870"; nothing for a challenge.
const rate = computed(() => (props.row.item.rate ? rateText(props.row.item.rate, props.row.item.approx) : ''))
const short = computed(() => (props.row.got || !props.levels ? [] : itemNeeds(props.row.item).filter((n) => (props.levels[n.skill] || 1) < n.level)))
// (two skills have to share the foot with the button, so their names are cut short there; the tooltip has them in full)
const SHORT = { Attack: 'Atk', Strength: 'Str', Defence: 'Def', Ranged: 'Range' }
const levelList = (needs) => needs.map((n) => `${n.level} ${needs.length > 1 ? SHORT[n.skill] || n.skill : n.skill}`).join(', ')
const shortText = computed(() => levelList(short.value))
const neededText = computed(() => levelList(itemNeeds(props.row.item)))
// The whole of it, for the tooltip and the notes: with a player, what they are short of and where they stand.
const needsSay = computed(() => {
  if (short.value.length) return `${needsText(props.row.item, short.value)} (you're ${short.value.map((n) => props.levels[n.skill]).join(', ')}).`
  return !props.levels && needsText(props.row.item) ? `${needsText(props.row.item)}.` : ''
})
const gotText = computed(() => (props.row.goal.gotAt ? new Date(props.row.goal.gotAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''))
const ringPct = computed(() => (props.row.got ? 100 : Math.round((props.row.odds?.chance || 0) * 100)))
const count = (n, unit) => `${n.toLocaleString('en-US')} ${unit}${n === 1 ? '' : 's'}`

// The big figure and the line under it: the chance of a drop by now (the drop rate until the kills are known), or how often a challenge has been beaten.
const headline = computed(() => {
  const r = props.row
  if (r.got) return 'Completed'
  if (r.odds) return r.odds.chance == null ? rate.value : `${percentText(r.odds.chance)} chance`
  if (r.kills == null) return '–'
  if (r.item.kind === 'completion') return r.kills ? `Beaten ${count(r.kills, 'time')}` : 'Not beaten yet'
  return `${count(r.kills, r.unit)} done`
})
const under = computed(() => {
  const r = props.row
  if (r.got) return r.kills != null ? count(r.kills, r.unit) : ''
  if (!r.odds) return r.kills == null && r.item.activity ? 'Set your player for your count' : ''
  if (r.kills == null) return r.item.activity ? 'Set your player for your odds' : `Type your ${r.unit}s above`
  return `${count(r.kills, r.unit)} · ${rate.value}`
})
</script>
