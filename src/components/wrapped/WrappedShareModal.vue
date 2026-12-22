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
            <SharePreview :src="imageUrl" :alt="`${wrapped.displayName}'s ${wrapped.year} Wrapped`" :filename="filename" loading-text="Drawing your Wrapped…" @download="sent('download')" />
          </div>

          <div class="wrs-side">
            <div v-if="wrapped.slides.length > 1" class="wrs-pick" role="group" aria-label="Which picture">
              <button v-for="s in wrapped.slides" :key="s" type="button" class="wr-pick-chip" :class="{ on: picked === s }" :aria-pressed="picked === s" @click="picked = s">{{ slideName(s) }}</button>
            </div>

            <div class="wrs-size" role="group" aria-label="Picture size">
              <button v-for="o in SIZES" :key="o.key" type="button" :class="{ on: size === o.key }" :aria-pressed="size === o.key" @click="size = o.key">{{ o.label }}<small>{{ o.note }}</small></button>
            </div>

            <p class="wrs-text">{{ text }}</p>

            <div class="wrs-actions">
              <button v-if="canShareImage" class="btn btn-primary wrs-copy" type="button" :disabled="!file" @click="shareImage"><ShareIcon name="share" />{{ file ? 'Share image' : 'Getting the picture ready…' }}</button>
              <CopyButton class="btn wrs-copy" :class="canShareImage ? 'btn-ghost' : 'btn-primary'" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <a class="btn share-x" :href="facebookUrl" target="_blank" rel="noopener" @click="shareFacebook"><ShareIcon name="facebook" />Facebook</a>
              <a class="btn share-x" :href="whatsappUrl" target="_blank" rel="noopener" @click="sent('whatsapp')"><ShareIcon name="whatsapp" />WhatsApp</a>
              <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
              <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
              <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
              <button v-if="canNativeShare && !canShareImage" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
            </div>
            <p class="wrs-hint">The link shows a preview card in Discord, Facebook, WhatsApp, X and Reddit. To post the picture itself, {{ canShareImage ? 'use Share image' : 'download or copy it' }}.</p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import CopyButton from '@/components/CopyButton.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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

const SLIDE_NAMES = { summary: 'Year card', xp: 'XP', skill: 'Skill', day: 'Best day', streak: 'Streak', levels: 'Levels', nines: '99s', milestones: 'Milestones', bosses: 'Bosses', extras: 'Clues & more', persona: 'You are' }
const slideName = (s) => (s === 'extras' ? props.wrapped.activities?.extras?.short : null) || SLIDE_NAMES[s]
const picked = ref(props.wrapped.slides.includes(props.slide) ? props.slide : 'summary')

const SIZES = [{ key: 'post', label: 'Post', note: 'Discord, Reddit, X' }, { key: 'story', label: 'Story', note: 'Instagram, TikTok, Snap' }]
const size = ref('post')
const imageUrl = computed(() => cardsApi.wrappedImageUrl(props.wrapped.username, picked.value, props.wrapped.year, props.mode, false, size.value === 'story' ? 'story' : ''))
const filename = computed(() => `${props.wrapped.username}-wrapped-${props.wrapped.year}-${picked.value}${size.value === 'story' ? '-story' : ''}.png`)
// Every button gives a link marked with its own name (?utm_source=wrapped-facebook), so the visitor log shows which way of sharing brings people in.
const linkFor = (method) => cardsApi.wrappedShareUrl(props.wrapped.username, props.wrapped.year, props.mode, `wrapped-${method}`)
// The challenge is only offered for the main account: the head-to-head page is not made for hardcore years.
const text = computed(() => shareText(props.wrapped, { challenge: props.mode === 'main' }))
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(linkFor('x'))}&hashtags=OSRS`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(linkFor('reddit'))}&title=${encodeURIComponent(text.value)}`)
// Facebook shows the link's preview card (its own text box is up to the person); WhatsApp sends the words and the link together.
const facebookUrl = computed(() => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(linkFor('facebook'))}&hashtag=${encodeURIComponent('#TickGainsWrapped')}`)
const whatsappUrl = computed(() => `https://wa.me/?text=${encodeURIComponent(`${text.value} ${linkFor('whatsapp')}`)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const sent = (method) => track('wrapped_share', { method, slide: picked.value, size: size.value, item: props.wrapped.username.toLowerCase() })

// On a phone the picture itself can go to the share sheet (Instagram, Snapchat, Messages, Discord). It is fetched ahead of the tap: a browser only
// opens the sheet straight from one, and would refuse after waiting for a download.
const canShareImage =
  typeof navigator !== 'undefined' &&
  typeof navigator.canShare === 'function' &&
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(pointer: coarse)').matches &&
  navigator.canShare({ files: [new File([''], 'wrapped.png', { type: 'image/png' })] })
const file = ref(null)
watch(
  imageUrl,
  async (url) => {
    if (!canShareImage) return
    file.value = null
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error('bad response')
      const blob = await res.blob()
      if (imageUrl.value === url) file.value = new File([blob], filename.value, { type: 'image/png' })
    } catch {
      // The button stays waiting; the download on the picture still works.
    }
  },
  { immediate: true },
)
async function shareImage() {
  if (!file.value) return
  sent('native')
  try {
    await navigator.share({ files: [file.value], text: `${text.value} ${linkFor('native')}` })
  } catch {
    // Dismissed.
  }
}

// Facebook only takes the link (and a hashtag) from the page that opens it, not the words, so the caption is copied first and the toast says to paste it.
async function shareFacebook() {
  sent('facebook')
  try {
    await navigator.clipboard.writeText(text.value)
    showToast('Caption copied. Paste it into your post.')
  } catch {
    // The post still opens with the link; the caption is shown above to copy by hand.
  }
}
async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(linkFor('copy'))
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
    await navigator.share({ title: text.value, text: text.value, url: linkFor('native') })
  } catch {
    // Dismissed.
  }
}
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
