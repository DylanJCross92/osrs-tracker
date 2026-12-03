<template>
  <Teleport to="body">
    <div class="wrs" @click.self="$emit('close')">
      <div class="wrs-card" role="dialog" aria-modal="true" :aria-label="`Share your ${wrapped.year} Wrapped`">
        <header class="wrs-head">
          <div>
            <p class="wrs-kicker"><svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>Wrapped {{ wrapped.year }}</p>
            <h2>Share your Wrapped</h2>
          </div>
          <button class="wrs-close" type="button" aria-label="Close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div class="wrs-body">
          <div class="wrs-pic">
            <SharePreview :src="imageUrl" :alt="`${wrapped.displayName}'s ${wrapped.year} Wrapped`" :filename="`${wrapped.username}-wrapped-${wrapped.year}-${picked}.png`" loading-text="Drawing your Wrapped…" @download="sent('download')" />
          </div>

          <div class="wrs-side">
            <div v-if="wrapped.slides.length > 1" class="wrs-pick" role="group" aria-label="Which picture">
              <button v-for="s in wrapped.slides" :key="s" type="button" class="wr-pick-chip" :class="{ on: picked === s }" :aria-pressed="picked === s" @click="picked = s">{{ slideName(s) }}</button>
            </div>

            <p class="wrs-text">{{ text }}</p>

            <div class="wrs-actions">
              <CopyButton class="btn btn-primary wrs-copy" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
              <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
              <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
              <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
            </div>
            <p class="wrs-hint">The link shows your summary card in Discord, X and Reddit. To share one of the other pictures, download or copy it.</p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import CopyButton from '@/components/CopyButton.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { cardsApi } from '@/api/cards'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { shareText } from '@/utils/wrapped'

// Share one picture from the year in review: the summary (what a link unfurls into) or a single slide, to save, copy or post.
const props = defineProps({
  wrapped: { type: Object, required: true },
  mode: { type: String, default: 'main' },
  slide: { type: String, default: 'summary' },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const SLIDE_NAMES = { summary: 'Summary', xp: 'XP', skill: 'Skill', day: 'Best day', streak: 'Streak', levels: 'Levels', nines: '99s', milestones: 'Milestones', bosses: 'Bosses', extras: 'Clues & more', persona: 'You are' }
const slideName = (s) => (s === 'extras' ? props.wrapped.activities?.extras?.short : null) || SLIDE_NAMES[s]
const picked = ref(props.wrapped.slides.includes(props.slide) ? props.slide : 'summary')

const imageUrl = computed(() => cardsApi.wrappedImageUrl(props.wrapped.username, picked.value, props.wrapped.year, props.mode))
const link = computed(() => cardsApi.wrappedShareUrl(props.wrapped.username, props.wrapped.year, props.mode))
const text = computed(() => shareText(props.wrapped))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(text.value)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const sent = (method) => track('wrapped_share', { method, slide: picked.value, item: props.wrapped.username.toLowerCase() })

async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(link.value)
    showToast('Link copied!')
    return true
  } catch {
    showToast('Could not copy the link.')
    return false
  }
}
async function copyImage() {
  sent('copy_image')
  try {
    const blob = await fetch(imageUrl.value).then((r) => r.blob())
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
    showToast('Image copied! Paste it anywhere.')
    return true
  } catch {
    showToast('Could not copy the image. Use the download button on the picture instead.')
    return false
  }
}
async function nativeShare() {
  sent('native')
  try {
    await navigator.share({ title: text.value, text: text.value, url: link.value })
  } catch {
    // Dismissed.
  }
}
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
