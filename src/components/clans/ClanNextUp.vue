<template>
  <!-- The next few things on the clan's calendar, on the Overview. Nothing at all when there is nothing planned, unless the reader can add something. -->
  <section v-if="!loaded || items.length || canManage" class="cl-sec ccal cnext" aria-labelledby="cnext-h">
    <header class="cl-sec-head">
      <h2 id="cnext-h" class="sec-title">Coming up</h2>
      <button class="btn-text" type="button" @click="emit('more')">Open the calendar →</button>
    </header>
    <div v-if="!loaded" class="dash-sk" aria-busy="true" aria-label="Loading what is coming up">
      <div v-for="n in 2" :key="n" class="cnext-row"><span class="sk sk-w40">Today</span><span class="sk sk-w80">Event name</span></div>
    </div>
    <p v-else-if="!items.length" class="dash-empty">Nothing is planned yet. Add an event and everyone in the clan will see it here.</p>
    <ul v-else class="cnext-list">
      <li v-for="it in items" :key="it.key" class="cnext-row" :data-kind="it.type === 'race' ? 'race' : it.kind">
        <span class="cnext-when" :class="{ 'is-now': whenText(it, now) === 'On now' }">{{ whenText(it, now) }}</span>
        <div class="cnext-what">
          <RouterLink v-if="it.type === 'race'" class="ccal-title" :to="it.url">{{ it.title }}</RouterLink>
          <b v-else class="ccal-title">{{ it.title }}</b>
          <span class="ccal-tag">{{ it.type === 'race' ? (it.kind === 'bingo' ? 'Bingo starts' : 'Competition starts') : kindLabel(it.kind) }}</span>
          <span v-if="it.location" class="ccal-where">{{ it.location }}</span>
          <ClanRsvp v-if="it.type === 'event'" :slug="slug" :item="it" :member="isMember" @changed="setRsvp(it, $event)" />
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { clansApi } from '@/api/clans'
import ClanRsvp from '@/components/clans/ClanRsvp.vue'
import { kindLabel, nextUp, whenText } from '@/utils/clanCalendar'
import '@/assets/css/clan-calendar.css'

// The clan's next few events, competitions and bingos (looking two weeks ahead), with the chance to say you are coming.
const props = defineProps({ slug: { type: String, required: true }, canManage: { type: Boolean, default: false } })
const emit = defineEmits(['more'])

const LOOK_AHEAD_MS = 14 * 86_400_000
const now = ref(new Date())
const data = ref({ events: [], races: [] })
const isMember = ref(false)
const loaded = ref(false)
const items = computed(() => nextUp(data.value.events, data.value.races, now.value.getTime(), 3))

onMounted(async () => {
  const from = new Date()
  // From the start of today, so an event still on counts.
  from.setHours(0, 0, 0, 0)
  try {
    const out = await clansApi.calendar(props.slug, from.toISOString(), new Date(from.getTime() + LOOK_AHEAD_MS).toISOString())
    data.value = { events: out.events || [], races: out.races || [] }
    isMember.value = Boolean(out.viewer?.role)
  } catch {
    // Nothing to show is fine: the Overview is complete without it.
  } finally {
    loaded.value = true
  }
})

function setRsvp(item, rsvp) {
  const found = data.value.events.find((e) => e.id === item.id && Date.parse(e.startsAt) === item.at)
  if (found) found.rsvp = rsvp
}
</script>
