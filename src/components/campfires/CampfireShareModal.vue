<template>
  <Teleport to="body">
    <div class="wrs" @click.self="$emit('close')">
      <div class="wrs-card" role="dialog" aria-modal="true" :aria-label="`Share the ${fire.skill} fire`">
        <header class="wrs-head">
          <div>
            <p class="wrs-kicker">Campfires</p>
            <h2>Share the {{ fire.skill }} fire</h2>
          </div>
          <button class="wrs-close" type="button" aria-label="Close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div class="wrs-body">
          <div class="wrs-pic">
            <SharePreview :src="imageUrl" :alt="`${player}'s logs on the ${fire.skill} fire`" :filename="`${player}-${fire.skill}-campfire.png`.toLowerCase()" loading-text="Drawing your fire…" @download="sent('download')" />
          </div>

          <div class="wrs-side">
            <p class="wrs-text">{{ text }}</p>
            <div class="wrs-actions">
              <CopyButton class="btn btn-primary wrs-copy" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
              <a class="btn share-x" :href="xUrl" target="_blank" rel="noopener" @click="sent('x')"><ShareIcon name="x" />Post on X</a>
              <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="sent('reddit')"><ShareIcon name="reddit" />Reddit</a>
              <CopyButton v-if="canCopyImage" class="btn btn-ghost" :action="copyImage" busy-label="Copying…"><ShareIcon name="image" />Copy image</CopyButton>
              <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More…</button>
            </div>
            <p class="wrs-hint">The link always shows today's fire. Download or copy the picture to keep it as it is now.</p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import SharePreview from '@/components/SharePreview.vue'
import { campfiresApi } from '@/api/campfires'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'

const props = defineProps({
  // The open fire: { skill, xp, stage }.
  fire: { type: Object, required: true },
  player: { type: String, required: true },
  gain: { type: Number, required: true },
})
const emit = defineEmits(['close'])
const { showToast } = useToast()

const imageUrl = computed(() => campfiresApi.cardUrl(props.fire.skill, props.player))
const link = computed(() => campfiresApi.shareUrl(props.fire.skill, props.player))
const text = computed(() =>
  props.fire.stage.key === 'bonfire'
    ? `I helped light a ${props.fire.skill} bonfire: +${formatXp(props.gain)} XP of mine on today's fire.`
    : `I put +${formatXp(props.gain)} XP on today's ${props.fire.skill} fire.`,
)
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.value)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(link.value)}&title=${encodeURIComponent(text.value)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof window !== 'undefined' && typeof window.ClipboardItem !== 'undefined'
const sent = (method) => track('campfire_share', { method, skill: props.fire.skill, item: `${props.player.toLowerCase()} · ${props.fire.skill.toLowerCase()}` })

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
    /* closed without sharing */
  }
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
