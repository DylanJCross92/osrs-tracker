<template>
  <Teleport to="body">
    <div class="wrs" @click.self="$emit('close')">
      <div class="wrs-card tws-card" :class="`is-${size}`" role="dialog" aria-modal="true" aria-label="Share this match">
        <header class="wrs-head">
          <div>
            <p class="wrs-kicker">Account twin</p>
            <h2>Share this match</h2>
          </div>
          <button class="wrs-close" type="button" aria-label="Close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div class="wrs-body">
          <div class="wrs-pic" :class="`is-${size}`">
            <SharePreview :src="imageUrl" :alt="alt" :filename="filename" loading-text="Drawing the picture…" @download="sent('download')" />
          </div>

          <div class="wrs-side">
            <div class="wrs-size" role="group" aria-label="Picture size">
              <button v-for="o in SIZES" :key="o.key" type="button" :class="{ on: size === o.key }" :aria-pressed="size === o.key" @click="size = o.key">{{ o.label }}<small>{{ o.note }}</small></button>
            </div>

            <p class="wrs-text">{{ text }}</p>

            <div class="wrs-actions">
              <button v-if="canShareImage" class="btn btn-primary wrs-copy" type="button" :disabled="!file" @click="shareImage"><ShareIcon name="share" />{{ file ? 'Share image' : 'Getting the picture ready…' }}</button>
              <CopyButton class="btn wrs-copy" :class="canShareImage ? 'btn-ghost' : 'btn-primary'" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
              <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
              <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
              <button v-if="canNativeShare && !canShareImage" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
            </div>
            <p class="wrs-hint">The link shows a preview card in Discord, X and Reddit. To post the picture itself, {{ canShareImage ? 'use Share image' : 'download or copy it' }}.</p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import '@/assets/css/campfires+wrapped.css'
import '@/assets/css/wrapped.css'
import '@/assets/css/twin.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import SharePreview from '@/components/SharePreview.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { twinApi } from '@/api/twin'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'

// Share this match the way the rest of the site shares: the picture (wide for a post, square for a feed, tall for a Story) to save, copy or post, and the link.
const props = defineProps({
  data: { type: Object, required: true },
  withName: { type: String, default: '' },
  kind: { type: String, default: '' },
  neutral: { type: Boolean, default: false },
  link: { type: String, required: true },
  text: { type: String, required: true },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const SIZES = [
  { key: 'wide', label: 'Post', note: 'Discord, Reddit, X' },
  { key: 'square', label: 'Square', note: 'Instagram, feeds' },
  { key: 'story', label: 'Story', note: 'Instagram, TikTok, Snap' },
]
const size = ref('wide')
const player = computed(() => props.data.player.username)
const imageUrl = computed(() => twinApi.imageUrl(player.value, props.withName, { shape: size.value, kind: props.kind, neutral: props.neutral }))
const filename = computed(() => `tickgains-twin-${player.value}${size.value === 'wide' ? '' : `-${size.value}`}.png`)
const alt = computed(() => `${props.data.player.displayName} and ${props.data.twin.displayName}`)
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(props.text)}&url=${encodeURIComponent(props.link)}&hashtags=OSRS`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(props.link)}&title=${encodeURIComponent(props.text)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const sent = (method) => track('twin_share', { method, size: size.value, item: player.value.toLowerCase() })

// On a phone the picture itself can go to the share sheet. It is fetched ahead of the tap, as a browser only opens the sheet straight from one.
const canShareImage =
  typeof navigator !== 'undefined' &&
  typeof navigator.canShare === 'function' &&
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(pointer: coarse)').matches &&
  navigator.canShare({ files: [new File([''], 'twin.png', { type: 'image/png' })] })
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
    await navigator.share({ files: [file.value], text: `${props.text} ${props.link}` })
  } catch {
    // Dismissed.
  }
}
async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(props.link)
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
    await navigator.share({ title: props.text, text: props.text, url: props.link })
  } catch {
    // Dismissed.
  }
}
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
