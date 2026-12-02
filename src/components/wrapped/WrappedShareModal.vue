<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card rec-share-modal" role="dialog" aria-modal="true" :aria-label="`Share your ${wrapped.year} Wrapped`">
      <div class="share-modal-header">
        <h2>Share your Wrapped</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <div v-if="wrapped.slides.length > 1" class="wr-pick" role="group" aria-label="Which picture">
        <button v-for="s in wrapped.slides" :key="s" type="button" class="wr-pick-chip" :class="{ on: picked === s }" :aria-pressed="picked === s" @click="picked = s">{{ SLIDE_NAMES[s] }}</button>
      </div>

      <SharePreview :src="imageUrl" :alt="`${wrapped.displayName}'s ${wrapped.year} Wrapped`" :filename="`${wrapped.username}-wrapped-${wrapped.year}-${picked}.png`" loading-text="Drawing your Wrapped…" @download="sent('download')" />

      <p class="rec-share-text">{{ text }}</p>

      <div class="share-actions">
        <button class="btn btn-primary share-wide" type="button" @click="copyLink"><ShareIcon name="link" />Copy link</button>
        <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
        <button v-if="canCopyImage" class="btn btn-ghost" type="button" :disabled="copyingImage" @click="copyImage"><ShareIcon name="image" />{{ copyingImage ? 'Copying…' : 'Copy image' }}</button>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
      </div>
      <p class="empty-hint share-modal-hint">The link shows your summary card in Discord, X and Reddit. To share one of the other pictures, download or copy it.</p>
    </div>
  </div>
</template>

<script setup>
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

const SLIDE_NAMES = { summary: 'Summary', xp: 'XP', skill: 'Skill', day: 'Best day', streak: 'Streak', levels: 'Levels', nines: '99s', milestones: 'Milestones', persona: 'You are' }
const picked = ref(props.wrapped.slides.includes(props.slide) ? props.slide : 'summary')
const copyingImage = ref(false)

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
  } catch {
    showToast('Could not copy the link.')
  }
}
async function copyImage() {
  sent('copy_image')
  copyingImage.value = true
  try {
    const blob = await fetch(imageUrl.value).then((r) => r.blob())
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
    showToast('Image copied! Paste it anywhere.')
  } catch {
    showToast('Could not copy the image. Use the download button on the picture instead.')
  } finally {
    copyingImage.value = false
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
