<template>
  <Teleport to="body">
    <div class="wrs" @click.self="$emit('close')">
      <div class="wrs-card" role="dialog" aria-modal="true" :aria-label="heading">
        <header class="wrs-head">
          <div>
            <p class="wrs-kicker">Campfires · {{ date }}</p>
            <h2>{{ heading }}</h2>
          </div>
          <button class="wrs-close" type="button" aria-label="Close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div class="wrs-body">
          <div class="wrs-pic">
            <SharePreview :src="imageUrl" :alt="text" :filename="filename" loading-text="Drawing the winner…" @download="sent('download')" />
          </div>

          <div class="wrs-side">
            <p class="wrs-text">{{ text }}</p>
            <div class="wrs-actions">
              <!-- Where the device can hand a picture to another app, that comes first -->
              <button v-if="canShareImage" class="btn btn-primary wrs-copy" type="button" :disabled="!file" @click="shareImage"><ShareIcon name="share" />Share picture</button>
              <CopyButton v-if="canCopyImage" class="btn" :class="canShareImage ? 'btn-ghost' : 'btn-primary wrs-copy'" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy picture</CopyButton>
              <CopyButton class="btn btn-ghost" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <CopyButton class="btn btn-ghost cf-recap" :action="copyRecap"><ShareIcon name="link" />Copy as text</CopyButton>
              <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
              <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
            </div>
            <p class="wrs-hint">Paste the picture or the link into Discord. “Copy as text” lists the day’s top fires and who kept them.</p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import SharePreview from '@/components/SharePreview.vue'
import { campfiresApi } from '@/api/campfires'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { campfireRecap, winnerDate, winnerText } from '@/utils/campfireRecap'

// The share window for a finished day's Firekeeper: the winner's picture, and every way to pass it on.
const props = defineProps({
  // The day's results as the overview has them: { day, fires: [{ skill, xp, keeper }] }.
  yesterday: { type: Object, required: true },
  skill: { type: String, required: true },
  // That fire's Firekeeper ({ username, displayName, gain }), or null when the player is gone.
  keeper: { type: Object, default: null },
  mine: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const biggest = computed(() => props.yesterday.fires[0]?.skill === props.skill)
const date = computed(() => winnerDate(props.yesterday.day))
const heading = computed(() => (props.mine ? 'Share your win' : props.keeper ? `Share ${props.keeper.displayName}’s win` : `Share the ${props.skill} fire`))
const text = computed(() => winnerText({ day: props.yesterday.day, skill: props.skill, keeper: props.keeper, biggest: biggest.value, mine: props.mine }))
const imageUrl = computed(() => campfiresApi.resultUrl(props.yesterday.day, props.skill))
const link = computed(() => campfiresApi.winnerUrl(props.yesterday.day, props.skill))
const filename = computed(() => `${props.keeper?.username || props.skill}-${props.skill}-firekeeper-${props.yesterday.day}.png`.toLowerCase().replace(/ /g, '-'))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(text.value)}`)
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const canShareImage = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof File !== 'undefined' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })
const sent = (method) => track('campfire_share', { method, skill: props.skill, item: `winner · ${props.yesterday.day} · ${props.skill.toLowerCase()}` })

const picture = () => fetch(imageUrl.value).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('bad response'))))
// Read ahead of the press: a phone only opens its share sheet straight from a tap, so there is no time to fetch then.
const file = ref(null)
async function shareImage() {
  sent('native')
  try {
    await navigator.share({ files: [file.value], text: `${text.value} ${link.value}` })
  } catch {
    /* closed without sharing */
  }
}
async function copy(write, done, failed) {
  try {
    await write()
    showToast(done)
    return true
  } catch {
    showToast(failed)
    return false
  }
}
function copyImage() {
  sent('copy_image')
  // The clipboard is given the picture as a promise, so that Safari still counts this as the press.
  return copy(() => navigator.clipboard.write([new window.ClipboardItem({ 'image/png': picture() })]), 'Picture copied! Paste it anywhere.', 'Could not copy the picture. Use the download button on it instead.')
}
function copyLink() {
  sent('copy_link')
  return copy(() => navigator.clipboard.writeText(link.value), 'Link copied!', 'Could not copy the link.')
}
function copyRecap() {
  sent('copy_recap')
  return copy(() => navigator.clipboard.writeText(campfireRecap(props.yesterday, link.value)), 'Recap copied!', 'Could not copy the recap.')
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  if (!canShareImage) return
  try {
    file.value = new File([await picture()], filename.value, { type: 'image/png' })
  } catch {
    /* the other ways of sharing are still there */
  }
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
