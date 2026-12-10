<template>
  <div class="gxtool gxa">
    <p class="gxt-lead">Get a notice when {{ item.name }} reaches a price you choose. It is checked every few minutes against the price shown above.</p>
    <form class="gxa-form" @submit.prevent="submit">
      <div class="gxa-dir" role="group" aria-label="Tell me when the price goes">
        <button type="button" :class="{ on: dir === 'above' }" :aria-pressed="dir === 'above'" @click="dir = 'above'">Goes above</button>
        <button type="button" :class="{ on: dir === 'below' }" :aria-pressed="dir === 'below'" @click="dir = 'below'">Drops below</button>
      </div>
      <label class="gxt-field gxa-price">
        <span>Price <em>gp</em></span>
        <NumberInput v-model="price" :min="1" :max="2147483647" aria-label="Alert price in gp" />
      </label>
      <button type="submit" class="btn btn-primary">Set alert</button>
    </form>
    <p v-if="error" class="gxt-err" role="alert">{{ error }}</p>

    <ul v-if="mine.length" class="gxa-list" aria-label="Your alerts for this item">
      <li v-for="a in mine" :key="a.id">
        <span>{{ a.dir === 'above' ? 'Above' : 'Below' }} <b>{{ gpText(a.price) }} gp</b></span>
        <span v-if="hit(a)" class="gxa-hit">Reached{{ loggedIn ? ': check your notifications' : '' }}</span>
        <button type="button" class="btn-text" :aria-label="`Remove the alert ${a.dir} ${a.price}`" @click="remove(a.id)">Remove</button>
      </li>
    </ul>
    <p v-if="!loggedIn" class="gxt-fine">
      Alerts are checked on our side, so they need an account: <RouterLink :to="`/signup?next=${encodeURIComponent(route.fullPath)}`">sign up free</RouterLink> or
      <RouterLink :to="`/login?next=${encodeURIComponent(route.fullPath)}`">log in</RouterLink> and they follow you to every device.
    </p>
    <p v-else class="gxt-fine">Each alert tells you once. Notices arrive in the bell, and by email if you turned email alerts on in your account.</p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import { useAuth } from '@/composables/useAuth'
import { useGeAlerts } from '@/composables/useGeAlerts'
import { gpText } from '@/utils/geFormat'
import { reached, referencePrice } from '@/utils/priceAlerts'

const props = defineProps({ item: { type: Object, required: true } })
const route = useRoute()
const { loggedIn } = useAuth()
const { forItem, add, remove } = useGeAlerts()
const dir = ref('above')
const price = ref(null)
const error = ref('')
const current = computed(() => referencePrice(props.item))
const mine = computed(() => forItem(props.item.slug))
const hit = (a) => reached(a, current.value)

function submit() {
  const res = add({ slug: props.item.slug, dir: dir.value, price: price.value, current: current.value })
  error.value = res.error || ''
  if (!res.error) price.value = null
}
</script>
