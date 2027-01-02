<template>
  <!-- Owner only: where the clan's updates go in Discord. The webhook address is pasted once and is never shown again -->
  <section class="cl-sec cdsc" aria-labelledby="cdsc-h">
    <header class="cl-sec-head">
      <h2 id="cdsc-h" class="sec-title">Discord</h2>
      <p class="cl-sec-blurb">Competitions, 99s, a weekly recap and calendar reminders, posted to a channel of yours.</p>
    </header>
    <div class="cl-panel cl-panel-pad">
      <template v-if="!state.connected">
        <p class="clan-note">Post this clan's competitions, 99s, a weekly recap and calendar reminders into a Discord channel. In Discord, open the channel's settings, then Integrations, then Webhooks, make one and copy its URL.</p>
        <form class="cdsc-form" novalidate @submit.prevent="connect">
          <label class="clan-field">
            <span>Webhook URL</span>
            <input v-model="url" type="text" name="discord-webhook" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://discord.com/api/webhooks/…" data-1p-ignore data-lpignore="true" data-form-type="other" :disabled="busy" />
          </label>
          <button class="btn btn-primary" type="submit" :disabled="busy || !url.trim()">{{ busy ? 'Connecting…' : 'Connect' }}</button>
        </form>
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
        <p v-if="state.error" class="cdsc-warn" role="status">{{ state.error }}</p>
      </template>

      <template v-else>
        <p class="cdsc-on"><span class="cdsc-dot" aria-hidden="true" />Connected<template v-if="state.webhookName"> as <b>{{ state.webhookName }}</b></template></p>
        <p v-if="state.error" class="cdsc-warn" role="status">{{ state.error }}</p>
        <ul class="cdsc-opts">
          <li v-for="o in OPTIONS" :key="o.key" class="clan-switch-row">
            <button type="button" class="clan-switch" :class="{ on: state.settings[o.key] }" role="switch" :aria-checked="state.settings[o.key]" :aria-label="o.label" :disabled="busy" @click="toggle(o.key)"><i /></button>
            <span class="cdsc-opt"><b class="clan-switch-label">{{ o.label }}</b><small>{{ o.help }}</small></span>
          </li>
        </ul>
        <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
        <div class="clan-btns">
          <button class="btn btn-ghost" type="button" :disabled="busy" @click="test">{{ tested ? 'Sent' : 'Send a test' }}</button>
          <button class="btn btn-ghost" type="button" :disabled="busy" @click="disconnect">{{ confirming ? 'Disconnect?' : 'Disconnect' }}</button>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { track } from '@/utils/analytics'

// `discord` is what the clan page gets for the owner: { connected, webhookName, settings, error }. The pasted address goes to the server and is
// forgotten here at once; nothing ever sends it back.
const props = defineProps({ slug: { type: String, required: true }, discord: { type: Object, required: true } })
const emit = defineEmits(['changed'])

const OPTIONS = [
  { key: 'competitions', label: 'Competitions', help: 'When one starts, and the results when it ends' },
  { key: 'milestones', label: '99s and 200m XP', help: 'When a member reaches one' },
  { key: 'weekly', label: 'Weekly recap', help: 'Monday: the top gainers of the week' },
  { key: 'calendar', label: 'Calendar reminders', help: 'Before an event on the clan calendar starts' },
]

const state = reactive({ ...props.discord, settings: { ...props.discord.settings } })
const url = ref('')
const busy = ref(false)
const error = ref('')
const tested = ref(false)
const confirming = ref(false)

const say = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')

async function run(fn) {
  busy.value = true
  error.value = ''
  try {
    await fn()
  } catch (err) {
    error.value = say(err)
  } finally {
    busy.value = false
  }
}

const connect = () => run(async () => {
  const out = await clansApi.discordConnect(props.slug, url.value.trim())
  url.value = ''
  Object.assign(state, { connected: true, webhookName: out.webhookName || null, error: null })
  track('clan_discord_connect')
  emit('changed')
})

const toggle = (key) => run(async () => {
  const { settings } = await clansApi.discordSettings(props.slug, { [key]: !state.settings[key] })
  state.settings = settings
})

const test = () => run(async () => {
  await clansApi.discordTest(props.slug)
  tested.value = true
  setTimeout(() => (tested.value = false), 3000)
})

const disconnect = async () => {
  if (!confirming.value) {
    confirming.value = true
    setTimeout(() => (confirming.value = false), 4000)
    return
  }
  await run(async () => {
    await clansApi.discordDisconnect(props.slug)
    Object.assign(state, { connected: false, webhookName: null, error: null })
    confirming.value = false
    emit('changed')
  })
}
</script>
