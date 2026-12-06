<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card rec-share-modal ms-share" role="dialog" aria-modal="true" :aria-label="words.heading">
      <div class="share-modal-header">
        <h2>{{ words.heading }}</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <div v-if="items.length > 1" class="ms-pick" role="group" aria-label="Which one to share">
        <button v-for="m in items" :key="milestoneSlug(m)" type="button" class="ms-chip" :class="{ on: milestoneSlug(m) === slug }" :aria-pressed="milestoneSlug(m) === slug" @click="slug = milestoneSlug(m)">
          <img v-if="m.skill" :src="skillIconSrc(m.skill)" alt="" width="16" height="16" />{{ milestoneLabel(m) }}
        </button>
      </div>

      <SharePreview :src="imageUrl" :alt="`${displayName} reached ${milestoneReached(current)}`" :filename="filename" loading-text="Drawing your card…" @download="sent('download')" />

      <p class="rec-share-text">{{ words.text }}</p>

      <div class="share-actions">
        <!-- Where the device can hand the picture itself to another app, that comes first -->
        <button v-if="canShareImage && !noFile" class="btn btn-primary share-wide ms-picture" type="button" :disabled="!file" @click="sharePicture"><ShareIcon name="share" />Share picture</button>
        <CopyButton :class="['btn', canShareImage && !noFile ? 'btn-ghost' : 'btn-primary share-wide']" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
        <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
        <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
        <button v-if="canNativeShare && !canShareImage" class="btn btn-ghost" type="button" @click="shareLink"><ShareIcon name="share" />More…</button>
      </div>
      <p class="empty-hint share-modal-hint">The link shows this card in Discord, X and Reddit.</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { cardsApi } from '@/api/cards'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { skillIconSrc } from '@/utils/osrsSkills'
import { freshlyReached, is99, milestoneLabel, milestoneReached, milestoneShareWords, milestoneSlug } from '@/utils/milestoneShare'

// The share window for a big milestone: its card, and every way to pass it on.
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  // One or more milestones ({ type, skill, value, occurredAt }), each one of those utils/milestoneShare.js has a card for.
  items: { type: Array, required: true },
  // Which of them to show first (its short name); the first when left out.
  start: { type: String, default: '' },
  // The viewer is this player, so the words are theirs.
  mine: { type: Boolean, default: false },
  // This is the name's Hardcore Worlds character.
  hardcore: { type: Boolean, default: false },
  // Development only: draw the card for something not reached yet (see ?fake99 on the profile).
  preview: { type: Boolean, default: false },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const slug = ref(props.items.some((m) => milestoneSlug(m) === props.start) ? props.start : milestoneSlug(props.items[0]))
const current = computed(() => props.items.find((m) => milestoneSlug(m) === slug.value) || props.items[0])
const words = computed(() => milestoneShareWords(current.value, { name: props.displayName, mine: props.mine, fresh: freshlyReached(current.value.occurredAt), count: props.items.length }))
const imageUrl = computed(() => (is99(current.value) ? cardsApi.level99ImageUrl(props.username, current.value.skill, props.preview, props.hardcore) : cardsApi.milestoneImageUrl(props.username, slug.value, props.preview, props.hardcore)))
const link = computed(() => (is99(current.value) ? cardsApi.level99ShareUrl(props.username, current.value.skill, props.hardcore) : cardsApi.milestoneShareUrl(props.username, slug.value, props.hardcore)))
const filename = computed(() => `${props.username}-${slug.value}.png`.toLowerCase().replace(/ /g, '-'))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(words.value.text)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS,OldSchoolRuneScape`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(words.value.text)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const canShareImage = canNativeShare && typeof navigator.canShare === 'function' && typeof File !== 'undefined' && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })
const sent = (method) => track(is99(current.value) ? 'level_99_share' : 'milestone_share', { method, item: props.username.toLowerCase() })

const picture = () => fetch(imageUrl.value).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('bad response'))))
// Read ahead of the press: a phone only opens its share sheet straight from a tap, so there is no time to fetch then.
const file = ref(null)
const noFile = ref(false)
watch(
  imageUrl,
  async (url) => {
    file.value = null
    noFile.value = false
    if (!canShareImage) return
    try {
      const blob = await picture()
      if (url === imageUrl.value) file.value = new File([blob], filename.value, { type: 'image/png' })
    } catch {
      // The other ways of sharing are still there.
      if (url === imageUrl.value) noFile.value = true
    }
  },
  { immediate: true },
)
async function sharePicture() {
  sent('native')
  try {
    await navigator.share({ files: [file.value], text: `${words.value.text} ${link.value}` })
  } catch {
    // Closed without sharing.
  }
}
async function shareLink() {
  sent('native')
  try {
    await navigator.share({ title: words.value.text, text: words.value.text, url: link.value })
  } catch {
    // Dismissed.
  }
}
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
    // The clipboard is given the picture as a promise, so that Safari still counts this as the press.
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': picture() })])
    showToast('Image copied! Paste it anywhere.')
    return true
  } catch {
    showToast('Could not copy the image. Use the download button on the card instead.')
    return false
  }
}
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
