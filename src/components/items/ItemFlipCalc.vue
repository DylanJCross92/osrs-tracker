<template>
  <div v-if="usable" class="gxtool gxt-flip">
    <div class="gxt-fields">
      <label class="gxt-field">
        <span>How many</span>
        <div class="gxt-input">
          <NumberInput v-model="qty" :min="1" :max="1e9" aria-label="Quantity" @update:model-value="used" />
          <button v-if="qty !== defaultQty" type="button" class="gxt-revert" :title="`Back to ${gpText(defaultQty)}`" aria-label="Back to the market value" @click.prevent="qty = defaultQty">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5" /></svg>
          </button>
        </div>
        <small v-if="errors.qty" class="gxt-err">{{ errors.qty }}</small>
        <small v-else-if="item.limit">Limit {{ item.limit.toLocaleString('en-US') }} every 4 hours</small>
      </label>
      <label class="gxt-field">
        <span>Buy at <em>each</em></span>
        <div class="gxt-input">
          <NumberInput v-model="buy" :min="0" :max="2e9" aria-label="Buy price each" @update:model-value="used" />
          <button v-if="buy !== item.low" type="button" class="gxt-revert" :title="`Back to ${gpText(item.low)}`" aria-label="Back to the market value" @click.prevent="buy = item.low">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5" /></svg>
          </button>
        </div>
        <small v-if="errors.buy" class="gxt-err">{{ errors.buy }}</small>
        <small v-else>Market {{ gpText(item.low) }}</small>
      </label>
      <label class="gxt-field">
        <span>Sell at <em>each</em></span>
        <div class="gxt-input">
          <NumberInput v-model="sell" :min="0" :max="2e9" aria-label="Sell price each" @update:model-value="used" />
          <button v-if="sell !== item.high" type="button" class="gxt-revert" :title="`Back to ${gpText(item.high)}`" aria-label="Back to the market value" @click.prevent="sell = item.high">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8" /><path d="M3 3v5h5" /></svg>
          </button>
        </div>
        <small v-if="errors.sell" class="gxt-err">{{ errors.sell }}</small>
        <small v-else>Market {{ gpText(item.high) }}</small>
      </label>
    </div>

    <template v-if="r.ok">
      <p class="gxt-answer" aria-live="polite">
        <span class="gxt-answer-label">You would make</span>
        <b :class="changeClass(r.profit)">{{ signedGp(r.profit) }} gp</b>
        <span class="gxt-answer-sub">after tax<template v-if="r.roi != null"> · {{ Math.abs(r.roi) < 0.05 ? '0.0' : r.roi.toFixed(1) }}% return</template></span>
      </p>
      <p v-if="r.profit < 0" class="gxt-warn">At these prices the tax and the spread leave a loss.</p>
      <p v-if="r.overLimit" class="gxt-warn">
        That is more than the {{ r.limit.toLocaleString('en-US') }} buy limit, so buying them all takes {{ r.windows }} four-hour windows.
      </p>
      <div class="gxt-working">
        <dl class="gxt-out">
          <div><dt>Investment</dt><dd>{{ gpText(r.investment) }} gp</dd></div>
          <div><dt>Spread before tax</dt><dd :class="changeClass(r.gross)">{{ signedGp(r.gross) }} gp</dd></div>
          <div><dt>Grand Exchange tax</dt><dd>{{ r.tax ? `-${gpText(r.tax)}` : '0' }} gp<small v-if="r.taxEach"> ({{ gpText(r.taxEach) }} each)</small></dd></div>
        </dl>
        <p class="gxt-fine">
          The tax is 2% of each sale, rounded down, at most 5,000,000 an item<template v-if="exempt">; {{ item.name }} pays none</template>.
          Buying and selling at the instant prices ({{ gpText(item.high) }} to buy, {{ gpText(item.low) }} to sell) {{ instantLoses ? 'loses money' : 'does not make a flip' }}.
        </p>
      </div>
    </template>
    <p class="gxt-fine">Offers may not fill and prices move while they wait, so profit is not guaranteed.</p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import NumberInput from '@/components/NumberInput.vue'
import { changeClass, gpText, signedGp } from '@/utils/geFormat'
import { geTax } from '@/utils/geTax'
import { flipResult } from '@/utils/itemMath'
import { itemCategory } from '@/data/itemUses'
import { trackItemOnce } from '@/utils/itemTrack'

// `item` is the item's page data (utils/ge price, limit and name). The numbers start at what a flip usually is: buy by offering the price sellers get
// now, sell by asking the price buyers pay now.
const props = defineProps({ item: { type: Object, required: true } })
const usable = computed(() => props.item.high != null && props.item.low != null)

const qty = ref(null)
const buy = ref(null)
const sell = ref(null)
const defaultQty = computed(() => props.item.limit || 1)
function reset() {
  qty.value = defaultQty.value
  buy.value = props.item.low
  sell.value = props.item.high
}
watch(() => props.item.id, reset, { immediate: true })
function used() {
  trackItemOnce('item_calc_used', props.item.id, { item_id: props.item.id, category: itemCategory(props.item.name)?.id || '', module: 'flip' })
}

const r = computed(() => flipResult({ qty: qty.value, buy: buy.value, sell: sell.value, name: props.item.name, limit: props.item.limit }))
const errors = computed(() => r.value.errors || {})
const exempt = computed(() => props.item.high > 0 && geTax(props.item.high, props.item.name) === 0 && geTax(1e6, props.item.name) === 0)
const instantLoses = computed(() => flipResult({ qty: 1, buy: props.item.high, sell: props.item.low, name: props.item.name }).margin < 0)
</script>
