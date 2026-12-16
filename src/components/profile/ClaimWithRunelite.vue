<template>
  <div class="cwr">
    <p class="claim-lead">Prove <b>{{ displayName }}</b> is yours from inside the game. No messages and no waiting for us, it takes about five minutes.</p>

    <div v-if="status.status === 'verified'" class="cwr-done" role="status">
      <span aria-hidden="true">✓</span>
      <p><b>{{ displayName }}</b> is yours.</p>
    </div>
    <template v-else>
      <p v-if="status.status === 'failed'" class="cwr-failed" role="alert">{{ status.message }}</p>
      <ol class="cwr-steps">
        <li v-for="(s, i) in steps" :key="s.title" :class="s.state" :aria-current="s.state === 'now' ? 'step' : undefined">
          <span class="cwr-num" aria-hidden="true">{{ s.state === 'done' ? '✓' : i + 1 }}</span>
          <div>
            <b>{{ s.title }}</b>
            <p>{{ s.text }}</p>
            <div v-if="s.command" class="cwr-cmd">
              <code>::tickgains claim</code>
              <CopyButton class="btn btn-ghost" :action="copyCommand">Copy</CopyButton>
            </div>
            <p v-if="s.live" class="cwr-live" role="status"><i aria-hidden="true" />{{ s.live }}</p>
          </div>
        </li>
      </ol>
      <p class="cwr-hint">
        You need the TickGains plugin on with your sync key in.
        <RouterLink :to="{ name: 'account', query: { tab: 'runelite' } }">Set it up</RouterLink>
      </p>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/claim-with-runelite.css'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import { runeliteApi } from '@/api/runelite'
import { useToast } from '@/composables/useToast'

// Claiming a profile with the RuneLite plugin. Everything is done in game; this shows the steps and follows along as they happen.
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
})
const emit = defineEmits(['verified'])
const { showToast } = useToast()

const status = ref({ status: 'none', message: '' })
// Which step the person is on: typing the command, standing still, or logging out.
const at = computed(() => ({ waiting: 1, armed: 2 })[status.value.status] ?? 0)
const steps = computed(() => {
  const state = (i) => (i < at.value ? 'done' : i === at.value ? 'now' : 'next')
  return [
    { state: state(0), title: 'Get a little XP, then type this in game', text: `Log in as ${props.displayName} and chop a tree or catch a fish. Then type this in the chatbox.`, command: at.value === 0 },
    { state: state(1), title: 'Stand still for 2 minutes', text: 'No training. We are checking that your new XP isn’t on the hiscores yet, which is how we know it’s you.', live: at.value === 1 ? 'Got it. RuneLite will tell you when to log out.' : '' },
    { state: state(2), title: 'Log out', text: 'When your hiscores update to match, the profile is yours.', live: at.value === 2 ? 'Waiting for your hiscores to update. You can close this.' : '' },
  ]
})

const POLL_MS = 5_000
let timer = null
let gone = false
let first = true
async function look() {
  if (first || document.visibilityState === 'visible') {
    try {
      const was = status.value.status
      status.value = await runeliteApi.claimStatus(props.username)
      // Only when it happens while this is open: an old success has already been told to the page.
      if (status.value.status === 'verified' && !first && was !== 'verified') emit('verified')
    } catch {
      /* try again on the next look */
    }
    first = false
  }
  if (!gone && status.value.status !== 'verified') timer = setTimeout(look, POLL_MS)
}
onMounted(look)
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
})

async function copyCommand() {
  try {
    await navigator.clipboard.writeText('::tickgains claim')
    return true
  } catch {
    showToast('Could not copy. Type it in game instead.')
    return false
  }
}
</script>
