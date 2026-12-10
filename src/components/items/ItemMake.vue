<template>
  <div v-if="result" class="gxtool gxm">
    <p class="gxt-answer">
      <span class="gxt-answer-label">{{ recipe.method.name }}: making {{ result.made > 1 ? `${result.made}` : 'one' }} costs</span>
      <b>{{ gpText(result.cost) }} gp</b>
      <span class="gxt-answer-sub">
        <template v-if="result.saving != null">
          buying {{ result.made > 1 ? 'them' : 'it' }} costs {{ gpText(Math.round(result.buyEach * result.made)) }} gp ·
          <b :class="changeClass(result.saving)">{{ result.saving >= 0 ? `saves ${gpText(result.saving)} gp` : `${gpText(Math.abs(result.saving))} gp dearer to make` }}</b>
        </template>
        <template v-else>no price to compare with</template>
      </span>
    </p>
    <div class="gxt-working">
      <table class="gxm-table">
        <thead><tr><th>Ingredient</th><th>Each</th><th>Total</th></tr></thead>
        <tbody>
          <tr v-for="i in result.inputs" :key="i.name"><td>{{ i.qty > 1 ? `${i.qty} × ` : '' }}{{ i.name }}</td><td>{{ gpText(i.each) }}</td><td>{{ gpText(i.total) }}</td></tr>
        </tbody>
      </table>
      <dl class="gxt-out">
        <div v-if="result.profitEach != null"><dt>Sold after tax</dt><dd :class="changeClass(result.profitEach)">{{ signedGp(result.profitEach) }} gp each</dd></div>
        <div v-if="recipe.xp"><dt>{{ recipe.method.skill }} XP</dt><dd>{{ recipe.xp.toLocaleString('en-US') }}<small> an action<template v-if="gpPerXp != null"> · {{ gpPerXp }} gp per XP</template></small></dd></div>
      </dl>
      <p class="gxt-fine">Ingredients are priced at what buying them right now costs. Assumes nothing fails and leaves out your time and anything you already own.</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount } from 'vue'
import { changeClass, gpText, signedGp } from '@/utils/geFormat'
import { priceOf, priceVersion, usePrices } from '@/utils/priceBook'
import { makeVsBuy } from '@/utils/itemMath'

// One recipe (data/itemUses.js recipesMaking()) priced from the Grand Exchange, against buying the finished item.
const props = defineProps({ recipe: { type: Object, required: true }, item: { type: Object, required: true } })
const release = usePrices([...props.recipe.inputs.map(([n]) => n), props.item.name])
onBeforeUnmount(release)
const result = computed(() => {
  void priceVersion.value
  // The item's own page figures are exact, so they stand in for it in the price book.
  const price = (name) => {
    if (name.toLowerCase() === props.item.name.toLowerCase() && props.item.high != null) return { buy: props.item.high, sell: props.item.low ?? props.item.high }
    const p = priceOf(name)
    // What it costs to buy right now, and what a sale gets right now: the same two prices the top of the page shows.
    return p ? { buy: p.high ?? p.low ?? null, sell: p.low ?? p.high ?? null } : null
  }
  return makeVsBuy(props.recipe, props.item.name, price)
})
// A recipe's cost against its XP: coins spent for each XP, only when the recipe's outputs are not sold back.
const gpPerXp = computed(() => (result.value && props.recipe.xp > 0 && result.value.cost > 0 ? Math.round((result.value.cost / props.recipe.xp) * 10) / 10 : null))
</script>
