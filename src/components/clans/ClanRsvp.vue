<template>
  <!-- Who is coming to one day of an event: the counts for everyone, and Going / Maybe for the clan's members -->
  <div v-if="member && open || text" class="crsvp">
    <span v-if="member && open" class="crsvp-btns" role="group" aria-label="Are you coming?">
      <button v-for="a in ANSWERS" :key="a.key" type="button" class="crsvp-btn" :class="{ on: item.rsvp?.mine === a.key }" :aria-pressed="item.rsvp?.mine === a.key" :disabled="busy" @click="answer(a.key)">{{ a.label }}</button>
    </span>
    <span v-if="text" class="crsvp-count">{{ text }}</span>
    <span v-if="error" class="crsvp-error" role="alert">{{ error }}</span>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { track } from '@/utils/analytics'
import { isOpen, rsvpText } from '@/utils/clanCalendar'
import '@/assets/css/clan-calendar.css'

// Going or Maybe for one day of an event. Tapping the answer you already gave takes it back. The new counts come back from the server and go up to
// the page through `changed`, so the calendar and the hover card show them at once.
const props = defineProps({
  slug: { type: String, required: true },
  item: { type: Object, required: true },
  member: { type: Boolean, default: false },
})
const emit = defineEmits(['changed'])

const ANSWERS = [{ key: 'going', label: 'Going' }, { key: 'maybe', label: 'Maybe' }]
const busy = ref(false)
const error = ref('')
const open = computed(() => isOpen(props.item))
const text = computed(() => rsvpText(props.item.rsvp))

async function answer(key) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const next = props.item.rsvp?.mine === key ? 'none' : key
  try {
    const out = await clansApi.calendarRsvp(props.slug, props.item.id, new Date(props.item.at).toISOString(), next)
    emit('changed', out.rsvp)
    track('clan_calendar_rsvp', { answer: next })
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Something went wrong, please try again.'
  } finally {
    busy.value = false
  }
}
</script>
