<template>
  <div class="arl">
    <header class="arl-head">
      <div v-if="!loading && !characters.length" class="arl-art" aria-hidden="true">
        <img v-for="src in CAPES" :key="src" :src="src" alt="" />
      </div>
      <div class="arl-head-text">
        <p v-if="!loading" class="arl-status" :class="`is-${state.tone}`" role="status"><i aria-hidden="true" />{{ state.label }}</p>
        <h2>TickGains for RuneLite</h2>
        <p>Your quests and diaries tick themselves off, your farm and bird house timers start by themselves, and your stats update the moment you log out.</p>
      </div>
    </header>

    <p v-if="loading" class="arl-muted arl-loading" role="status">Loading…</p>
    <template v-else>
      <p v-if="error" class="auth-error arl-error" role="alert">{{ error }}</p>

      <!-- Nothing synced yet: how to get there, one step at a time. -->
      <section v-if="!characters.length" class="arl-part">
        <h3>Set it up in a minute</h3>
        <ol class="arl-steps">
          <li :class="{ done: keyUsed }">
            <span class="arl-num" aria-hidden="true">{{ keyUsed ? '✓' : 1 }}</span>
            <div>
              <b>Install the plugin</b>
              <p>In RuneLite, open the <strong>Plugin Hub</strong> (the plug icon), search <strong>TickGains</strong> and press <strong>Install</strong>. It’s with RuneLite for review at the moment, so it may not show up there yet.</p>
            </div>
          </li>
          <li :class="{ done: keyUsed }">
            <span class="arl-num" aria-hidden="true">{{ keyUsed ? '✓' : 2 }}</span>
            <div>
              <b>Paste in your sync key</b>
              <template v-if="fresh">
                <p>Copy this into <strong>Sync key</strong> in the plugin’s settings, then tick <strong>Sync to TickGains</strong>. It is only shown once.</p>
                <div class="arl-key">
                  <code>{{ fresh }}</code>
                  <CopyButton class="btn btn-primary" :action="copyKey">Copy key</CopyButton>
                </div>
              </template>
              <template v-else-if="status?.key">
                <p>You made a key on {{ day(status.key.createdAt) }}. Paste it into <strong>Sync key</strong> in the plugin’s settings and tick <strong>Sync to TickGains</strong>. Didn’t keep it? Make another.</p>
                <div class="arl-actions"><button class="btn btn-ghost" type="button" :disabled="busy" @click="makeKey">Make a new key</button></div>
              </template>
              <template v-else>
                <p>The key lets the plugin save to your account. It can’t sign in as you or read anything.</p>
                <div class="arl-actions"><button class="btn btn-primary" type="button" :disabled="busy" @click="makeKey">Create my sync key</button></div>
              </template>
            </div>
          </li>
          <li>
            <span class="arl-num" aria-hidden="true">3</span>
            <div>
              <b>Log in to the game</b>
              <p v-if="status?.key" class="arl-waiting"><i aria-hidden="true" />Waiting for your first sync. Your character appears here by itself, about 10 seconds after you log in.</p>
              <p v-else>That’s it. Your character appears here about 10 seconds after you log in.</p>
            </div>
          </li>
        </ol>
      </section>

      <!-- Connected: each character and how far along they are. -->
      <template v-else>
        <section class="arl-part arl-character">
          <div v-if="characters.length > 1" class="arl-who" role="group" aria-label="Character">
            <button v-for="c in characters" :key="c.id" type="button" :class="{ on: c.id === current.id }" :aria-pressed="c.id === current.id" @click="picked = c.id">{{ c.name }}<small>{{ syncedAgo(c.syncedAt) }}</small></button>
          </div>
          <AccountRuneliteCharacter :key="current.id" :character="current" :busy="busy" @open="(to) => open(current, to)" @remove="remove(current)" />
          <p class="arl-muted arl-more">Got an alt or an ironman? Log in on it with the plugin on and it appears here too. The same key works.</p>
        </section>

        <section class="arl-part">
          <h3>Sync key</h3>
          <template v-if="fresh">
            <p class="arl-muted">Copy this into <strong>Sync key</strong> in the plugin’s settings. It is only shown once.</p>
            <div class="arl-key">
              <code>{{ fresh }}</code>
              <CopyButton class="btn btn-primary" :action="copyKey">Copy key</CopyButton>
            </div>
          </template>
          <p v-else-if="status?.key" class="arl-muted">Made {{ day(status.key.createdAt) }}. {{ status.key.lastUsedAt ? `RuneLite last used it ${when(status.key.lastUsedAt)}.` : 'RuneLite has not used it yet.' }}</p>
          <p v-else class="arl-muted">RuneLite is disconnected. Your ticked quests and diaries stay as they are. Create a key to start syncing again.</p>
          <div class="arl-actions">
            <button class="btn" :class="status?.key ? 'btn-ghost' : 'btn-primary'" type="button" :disabled="busy" @click="makeKey">{{ status?.key ? 'Make a new key' : 'Create sync key' }}</button>
            <button v-if="status?.key" class="btn btn-ghost" type="button" :disabled="busy" @click="turnOff">Disconnect</button>
          </div>
        </section>
      </template>

      <section class="arl-part">
        <h3>Your data</h3>
        <div class="arl-data">
          <div>
            <h4>What the plugin sends</h4>
            <ul class="arl-yes">
              <li>Which quests and diary tiers you have finished, and your quest points</li>
              <li>Your character’s name, account type and an ID that survives a name change</li>
              <li>That you logged out, so we can fetch your stats</li>
              <li>The seed you planted or that you filled a bird house, so we can start your timer</li>
              <li>Your XP, only if you type <code class="arl-cmd">::tickgains claim</code> in the game chat to claim your profile</li>
            </ul>
          </div>
          <div>
            <h4>What it never sends</h4>
            <ul class="arl-no">
              <li>Your password or Jagex login</li>
              <li>Your bank, gear or GP</li>
              <li>Your chat or friends list</li>
              <li>Where you are in the game</li>
            </ul>
          </div>
        </div>
        <p class="arl-muted arl-private">What it sends is private to your account. More in the <RouterLink :to="{ name: 'privacy' }">privacy policy</RouterLink>.</p>
      </section>

      <section class="arl-part">
        <h3>Questions</h3>
        <details v-for="f in FAQ" :key="f.q" class="arl-faq">
          <summary>{{ f.q }}</summary>
          <p>{{ f.a }}</p>
        </details>
      </section>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/account-runelite.css'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CopyButton from '@/components/CopyButton.vue'
import AccountRuneliteCharacter from '@/components/account/AccountRuneliteCharacter.vue'
import { runeliteApi } from '@/api/runelite'
import { gameImage } from '@/utils/gameImage'
import { syncedAgo } from '@/utils/runeliteSync'
import { useRequirements } from '@/composables/useRequirements'
import { startRuneliteSync, useRuneliteSync } from '@/composables/useRuneliteSync'

const CAPES = [gameImage('render', 'Quest_point_cape_detail.png'), gameImage('render', 'Achievement_diary_cape_detail.png')]
const FAQ = [
  { q: 'I logged in and nothing showed up', a: 'Check that “Sync to TickGains” is ticked in the plugin’s settings and that the key is pasted in. You need to be in the game world, not on the login screen. If you made a new key since, the old one has stopped working.' },
  { q: 'How often does it sync?', a: 'When you log in, within about 30 seconds of finishing a quest or diary tier, when you plant something or fill a bird house, and when you log out. You can turn the timers and the logout update off in the plugin’s settings.' },
  { q: 'Where do the timers show up?', a: 'In Tools at the bottom of any page, under Timers, on every device you are signed in on. They appear within about a minute.' },
  { q: 'Will it change things I ticked by hand?', a: 'Quests and diary tiers follow what the game says. Everything else you have told the planner, like gear and unlocks, is left alone.' },
  { q: 'Does it work on Leagues or Deadman?', a: 'It switches itself off there, and on other temporary worlds, so a seasonal character can never overwrite your main’s progress.' },
  { q: 'How do I stop it?', a: 'Untick “Sync to TickGains” in RuneLite to pause it, or press Disconnect here to cancel the key.' },
]

const router = useRouter()
const { setCharacter } = useRequirements()
const { status, refresh } = useRuneliteSync()
const loading = ref(!status.value)
const busy = ref(false)
const error = ref('')
// The key itself, only while this page is open: the server keeps just a hash of it.
const fresh = ref('')

const characters = computed(() => status.value?.characters || [])
// The character on show: the one picked, else whoever synced most recently.
const picked = ref(Number(useRoute().query.character) || null)
const current = computed(() => characters.value.find((c) => c.id === picked.value) || characters.value[0])
const keyUsed = computed(() => !!status.value?.key?.lastUsedAt)
const state = computed(() => {
  if (status.value?.key && characters.value.length) return { tone: 'on', label: 'Connected' }
  if (status.value?.key) return { tone: 'wait', label: 'Waiting for RuneLite' }
  return { tone: 'off', label: 'Not connected' }
})

// The page looks again by itself: often while someone is setting up and watching for their first sync, rarely once it works.
const WAITING_MS = 5_000
const SETTLED_MS = 30_000
let timer = null
let gone = false
function schedule() {
  clearTimeout(timer)
  if (gone) return
  timer = setTimeout(async () => {
    if (document.visibilityState === 'visible' && !busy.value) await refresh()
    schedule()
  }, status.value?.key && !characters.value.length ? WAITING_MS : SETTLED_MS)
}

onMounted(async () => {
  const res = await startRuneliteSync()
  if (!res && !status.value) error.value = 'Could not load this, check your connection and try again.'
  loading.value = false
  schedule()
})
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
})

async function run(work) {
  busy.value = true
  error.value = ''
  try {
    await work()
    await refresh()
  } catch (e) {
    error.value = e?.message || 'Something went wrong.'
  } finally {
    busy.value = false
    schedule()
  }
}
function makeKey() {
  if (status.value?.key && !window.confirm('Make a new key? The one in RuneLite now will stop working until you paste the new one in.')) return
  run(async () => {
    fresh.value = (await runeliteApi.createKey()).key
  })
}
function turnOff() {
  if (!window.confirm('Disconnect RuneLite? The plugin will stop being able to save to your account.')) return
  run(async () => {
    await runeliteApi.deleteKey()
    fresh.value = ''
  })
}
function remove(c) {
  if (!window.confirm(`Remove ${c.name}? Quests and diaries already ticked stay ticked.`)) return
  run(() => runeliteApi.deleteCharacter(c.id))
}
function open(c, to) {
  setCharacter(c.name)
  router.push({ name: to })
}
async function copyKey() {
  try {
    await navigator.clipboard.writeText(fresh.value)
    return true
  } catch {
    error.value = 'Could not copy it. Select the key and copy it yourself.'
    return false
  }
}

const day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
function when(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  return `on ${day(iso)}`
}
</script>
