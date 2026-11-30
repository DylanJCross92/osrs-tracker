<template>
  <div class="qtt">
    <p class="qt-hint">Start a timer and it keeps counting while you browse, or after you close this panel. When it is done, the Tools button shows a dot.</p>

    <ul class="qt-presets">
      <li v-for="p in TIMER_PRESETS" :key="p.id">
        <span><b>{{ p.label }}</b><small>{{ p.note }}</small></span>
        <button type="button" class="btn btn-ghost" @click="start({ id: p.id, label: p.label, minutes: p.minutes })">{{ running(p.id) ? 'Restart' : 'Start' }}</button>
      </li>
    </ul>

    <h3 class="qt-h">Your own</h3>
    <form class="qt-custom" novalidate @submit.prevent="addCustom">
      <input v-model.trim="name" class="qt-input" type="text" maxlength="40" placeholder="Name, e.g. Oak" autocomplete="off" aria-label="Timer name" />
      <input v-model.trim="time" class="qt-input qt-time" type="text" placeholder="1h30" autocomplete="off" aria-label="How long" />
      <button class="btn btn-primary" type="submit">Start</button>
    </form>
    <p v-if="error" class="qt-hint is-bad" role="alert">{{ error }}</p>

    <h3 class="qt-h">Running</h3>
    <ul v-if="timers.length" class="qt-running" aria-live="off">
      <li v-for="t in timers" :key="t.id" :class="{ ready: t.left <= 0 }">
        <span><b>{{ t.label }}</b><small>{{ t.left <= 0 ? `Done ${doneAgo(t)}` : `Ready at ${readyAt(t)}` }}</small></span>
        <b class="qt-left" :class="{ ready: t.left <= 0 }">{{ formatLeft(t.left) }}</b>
        <button type="button" class="qt-x qt-small" :aria-label="`Remove ${t.label}`" @click="removeTimer(t.id)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </li>
    </ul>
    <p v-else class="qt-hint">Nothing running.</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useQuickTools } from '@/composables/useQuickTools'
import { useToast } from '@/composables/useToast'
import { MAX_TIMERS, TIMER_PRESETS, formatLeft, parseDuration } from '@/utils/quickTools'

// Timers for the things people come back to: herb runs, bird houses, fruit trees, or anything set by hand. The end time is saved, so a timer
// survives closing the page, and follows a signed-in account to another device.
const { timers, startTimer, removeTimer, now } = useQuickTools()
const { showToast } = useToast()
const name = ref('')
const time = ref('')
const error = ref('')

const running = (id) => timers.value.some((t) => t.id === id && t.left > 0)
function start(t) {
  error.value = ''
  if (!startTimer(t)) error.value = `You can keep up to ${MAX_TIMERS} timers. Remove one first.`
  else showToast(`${t.label}: ${formatLeft(t.minutes * 60_000)}`)
}
function addCustom() {
  error.value = ''
  const minutes = parseDuration(time.value)
  if (minutes == null) {
    error.value = 'Enter a time like 90, 45m, 1h30 or 1:30 (up to a week).'
    return
  }
  const label = name.value || 'Timer'
  const id = `c-${Date.now().toString(36)}`
  if (!startTimer({ id, label, minutes })) {
    error.value = `You can keep up to ${MAX_TIMERS} timers. Remove one first.`
    return
  }
  name.value = ''
  time.value = ''
  showToast(`${label}: ${formatLeft(minutes * 60_000)}`)
}

const clock = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const readyAt = (t) => clock(t.endsAt)
function doneAgo(t) {
  void now.value
  const mins = Math.floor(-t.left / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  return `${Math.floor(mins / 60)} h ago`
}
</script>
